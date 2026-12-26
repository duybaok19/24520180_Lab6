import { useEffect, useMemo, useState } from 'react';
import type { QueueStore } from '../../bonus/bonus1-offline/offlineQueue';
import { AuthDialog } from '../../exercises/ex0-1-react19-auth/AuthDialog';
import { useAuthUser, type Subscribe } from '../../exercises/ex0-1-react19-auth/useAuthUser';
import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import { uploadEvidence, type PutFile } from '../../sprints/sprint-2-media-upload/uploadEvidence';
import type { Post } from '../../types/post';
import { FeedApp, type ClientUploadFn, type OfflineSupport } from './FeedApp';
import { fetchPosts } from './fetchPosts';

export interface RealAppDeps {
  apiUrl: string;
  subscribe: Subscribe;
  getToken: () => Promise<string>;
  login: (email: string, password: string) => Promise<void>;
  fetchFn: typeof fetch;
  createPusher: () => PusherLike;
  putFile: PutFile;
  createPreviewUrl: (file: File) => string;
  revokePreviewUrl: (url: string) => void;
  /** Có thì bằng chứng gửi lỗi do mất mạng được lưu lại và tự gửi khi có mạng (thường là IndexedDB). */
  offlineStore?: QueueStore;
}

type Load = { state: 'idle' } | { state: 'loading' } | { state: 'ready'; posts: Post[] } | { state: 'error' };

export function RealApp(deps: RealAppDeps) {
  const { apiUrl, subscribe, getToken, login, fetchFn, createPusher, putFile, createPreviewUrl, revokePreviewUrl, offlineStore } = deps;
  const { user, loading } = useAuthUser(subscribe);
  const [load, setLoad] = useState<Load>({ state: 'idle' });
  const [loginError, setLoginError] = useState(false);
  const signedIn = user !== null;
  const email = user?.email;
  const offline = useMemo<OfflineSupport | undefined>(
    () =>
      offlineStore
        ? {
            store: offlineStore,
            send: (queued) =>
              uploadEvidence(
                {
                  file: queued.file,
                  caption: queued.caption,
                  username: queued.username,
                  clientRequestId: queued.clientRequestId,
                  onProgress: () => undefined,
                },
                { baseUrl: apiUrl, getToken, fetchFn, putFile },
              ),
          }
        : undefined,
    [offlineStore, apiUrl, getToken, fetchFn, putFile],
  );

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    setLoad({ state: 'loading' });
    fetchPosts({ baseUrl: apiUrl, fetchFn, signal: controller.signal })
      .then((posts) => {
        setLoad({ state: 'ready', posts });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoad({ state: 'error' });
      });
    return () => {
      controller.abort();
    };
  }, [signedIn, apiUrl, fetchFn]);

  if (loading) return <p>Đang tải</p>;

  if (!user) {
    return (
      <main>
        <h1>Dòng bằng chứng cộng đồng</h1>
        {loginError ? <p role="alert">Đăng nhập thất bại, hãy kiểm tra lại email và mật khẩu</p> : null}
        <AuthDialog
          mode="login"
          onSubmit={(data) => {
            setLoginError(false);
            login(data.email, data.password).catch(() => {
              setLoginError(true);
            });
          }}
        />
      </main>
    );
  }

  if (load.state === 'error') {
    return <p role="alert">Không tải được danh sách bằng chứng</p>;
  }
  if (load.state !== 'ready') return <p>Đang tải</p>;

  const username = email?.split('@')[0] ?? 'người dùng';
  const upload: ClientUploadFn = ({ file, caption, clientRequestId, onProgress }) =>
    uploadEvidence({ file, caption, username, clientRequestId, onProgress }, { baseUrl: apiUrl, getToken, fetchFn, putFile });

  return (
    <FeedApp
      initialPosts={load.posts}
      stories={[]}
      createPusher={createPusher}
      upload={upload}
      username={username}
      createPreviewUrl={createPreviewUrl}
      revokePreviewUrl={revokePreviewUrl}
      {...(offline ? { offline } : {})}
    />
  );
}
