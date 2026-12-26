import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AuthListener } from '../../exercises/ex0-1-react19-auth/useAuthUser';
import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import { createInMemoryQueueStore } from '../../bonus/bonus1-offline/offlineQueue';
import { RealApp, type RealAppDeps } from './RealApp';

const post = {
  _id: 'p1',
  authorUid: 'uid-an',
  username: 'binh',
  caption: 'Bài đã có sẵn',
  mediaUrl: 'https://cdn.example.com/p1.jpg',
  createdAt: '2026-12-18T08:00:00.000Z',
};

const createPusher = (): PusherLike => ({
  subscribe: () => ({ bind: () => undefined, unbind_all: () => undefined }),
  unsubscribe: () => undefined,
  disconnect: () => undefined,
});

function setup(overrides: Partial<RealAppDeps> = {}) {
  let listener: AuthListener = () => undefined;
  const unsubscribe = vi.fn();
  const fetchFn = vi.fn(async () => new Response(JSON.stringify([post]), { status: 200 })) as unknown as typeof fetch;
  const deps: RealAppDeps = {
    apiUrl: 'https://api.example.test',
    subscribe: (next) => {
      listener = next;
      return unsubscribe;
    },
    getToken: async () => 'token-1',
    login: vi.fn(async () => undefined),
    fetchFn,
    createPusher,
    putFile: async () => undefined,
    createPreviewUrl: () => 'blob:preview',
    revokePreviewUrl: () => undefined,
    ...overrides,
  };
  render(<RealApp {...deps} />);
  return { deps, fetchFn, signIn: (email: string | null) => act(() => listener({ uid: 'uid-an', email })), signOut: () => act(() => listener(null)) };
}

describe('RealApp', () => {
  it('shows a loading message until the auth state is known', () => {
    setup();
    expect(screen.getByText('Đang tải')).toBeInTheDocument();
  });

  it('asks for a login when nobody is signed in and does not load posts', async () => {
    const { signOut, fetchFn } = setup();
    signOut();
    expect(await screen.findByRole('dialog', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('passes valid credentials to login', async () => {
    const login = vi.fn(async () => undefined);
    const { signOut } = setup({ login });
    signOut();
    await userEvent.type(await screen.findByLabelText('Email'), 'an@example.test');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'matkhau-demo-1');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(login).toHaveBeenCalledWith('an@example.test', 'matkhau-demo-1');
  });

  it('loads and shows the posts once the user is signed in', async () => {
    const { signIn, fetchFn } = setup();
    signIn('an@example.test');
    expect(await screen.findByText('Bài đã có sẵn')).toBeInTheDocument();
    expect(vi.mocked(fetchFn).mock.calls[0]?.[0]).toBe('https://api.example.test/api/v2/posts');
  });

  it('shows an error message when the posts cannot be loaded', async () => {
    const fetchFn = vi.fn(async () => new Response('{}', { status: 500 })) as unknown as typeof fetch;
    const { signIn } = setup({ fetchFn });
    signIn('an@example.test');
    expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được danh sách bằng chứng');
  });

  it('aborts the request and stops listening to auth when it unmounts', async () => {
    let signal: AbortSignal | undefined;
    const fetchFn = vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise<Response>(() => undefined);
    }) as unknown as typeof fetch;
    let listener: AuthListener = () => undefined;
    const unsubscribe = vi.fn();
    const { unmount } = render(
      <RealApp
        apiUrl="https://api.example.test"
        subscribe={(next) => {
          listener = next;
          return unsubscribe;
        }}
        getToken={async () => 't'}
        login={async () => undefined}
        fetchFn={fetchFn}
        createPusher={createPusher}
        putFile={async () => undefined}
        createPreviewUrl={() => 'blob:x'}
        revokePreviewUrl={() => undefined}
      />,
    );
    act(() => listener({ uid: 'u', email: 'a@example.test' }));
    await vi.waitFor(() => expect(signal).toBeDefined());
    unmount();
    expect(signal?.aborted).toBe(true);
    expect(unsubscribe).toHaveBeenCalled();
  });

  describe('offline queue (bonus 1)', () => {
    it('queues an upload that fails for lack of network, and sends a clientRequestId on the way', async () => {
      const store = createInMemoryQueueStore();
      const seen: string[] = [];
      const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        seen.push(`${init?.method ?? 'GET'} ${url}`);
        if (url.endsWith('/api/v2/posts') && (init?.method ?? 'GET') === 'GET') {
          return new Response(JSON.stringify([post]), { status: 200 });
        }
        throw new TypeError('Failed to fetch');
      }) as unknown as typeof fetch;
      const { signIn } = setup({ fetchFn, offlineStore: store });
      signIn('an@example.test');
      await screen.findByText('Bài đã có sẵn');
      await userEvent.type(screen.getByLabelText('Chú thích'), 'Bằng chứng khi mất mạng');
      await userEvent.upload(screen.getByLabelText('Ảnh bằng chứng'), new File(['x'], 'a.png', { type: 'image/png' }));
      await userEvent.click(screen.getByRole('button', { name: 'Gửi bằng chứng' }));
      expect(await screen.findByText('Chờ đồng bộ')).toBeInTheDocument();
      const stored = await store.list();
      expect(stored).toHaveLength(1);
      expect(stored[0]?.caption).toBe('Bằng chứng khi mất mạng');
      expect(stored[0]?.username).toBe('an');
      expect(stored[0]?.clientRequestId).toMatch(/^[0-9a-f-]{36}$/);
    });

    it('without an offline store a network failure shows an error as before', async () => {
      const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).endsWith('/api/v2/posts') && (init?.method ?? 'GET') === 'GET') {
          return new Response(JSON.stringify([post]), { status: 200 });
        }
        throw new TypeError('Failed to fetch');
      }) as unknown as typeof fetch;
      const { signIn } = setup({ fetchFn });
      signIn('an@example.test');
      await screen.findByText('Bài đã có sẵn');
      await userEvent.type(screen.getByLabelText('Chú thích'), 'Bằng chứng');
      await userEvent.upload(screen.getByLabelText('Ảnh bằng chứng'), new File(['x'], 'a.png', { type: 'image/png' }));
      await userEvent.click(screen.getByRole('button', { name: 'Gửi bằng chứng' }));
      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(screen.queryByText('Chờ đồng bộ')).not.toBeInTheDocument();
    });
  });
});
