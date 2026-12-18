import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useAuthUser, type AuthUser } from './useAuthUser';

type Listener = (user: AuthUser | null) => void;

function createFakeAuth() {
  let listener: Listener | undefined;
  const unsubscribe = vi.fn();
  const subscribe = vi.fn((callback: Listener) => {
    listener = callback;
    return unsubscribe;
  });
  const emit = (user: AuthUser | null) => {
    act(() => {
      listener?.(user);
    });
  };
  return { subscribe, unsubscribe, emit };
}

const an: AuthUser = { uid: 'uid-an', email: 'an@example.com' };

describe('useAuthUser', () => {
  it('starts loading with no user', () => {
    const { subscribe } = createFakeAuth();
    const { result } = renderHook(() => useAuthUser(subscribe));
    expect(result.current).toEqual({ user: null, loading: true });
  });

  it('subscribes exactly once on mount', () => {
    const { subscribe } = createFakeAuth();
    renderHook(() => useAuthUser(subscribe));
    expect(subscribe).toHaveBeenCalledTimes(1);
  });

  it('does not subscribe again when the component re-renders', () => {
    const { subscribe } = createFakeAuth();
    const { rerender } = renderHook(() => useAuthUser(subscribe));
    rerender();
    rerender();
    rerender();
    expect(subscribe).toHaveBeenCalledTimes(1);
  });

  it('stops loading and exposes the user after the first callback', () => {
    const { subscribe, emit } = createFakeAuth();
    const { result } = renderHook(() => useAuthUser(subscribe));
    emit(an);
    expect(result.current).toEqual({ user: an, loading: false });
  });

  it('stops loading with no user when nobody is signed in', () => {
    const { subscribe, emit } = createFakeAuth();
    const { result } = renderHook(() => useAuthUser(subscribe));
    emit(null);
    expect(result.current).toEqual({ user: null, loading: false });
  });

  it('follows later sign in and sign out events', () => {
    const { subscribe, emit } = createFakeAuth();
    const { result } = renderHook(() => useAuthUser(subscribe));
    emit(an);
    emit(null);
    expect(result.current.user).toBeNull();
    emit(an);
    expect(result.current.user).toEqual(an);
  });

  it('unsubscribes exactly once on unmount', () => {
    const { subscribe, unsubscribe } = createFakeAuth();
    const { unmount } = renderHook(() => useAuthUser(subscribe));
    expect(unsubscribe).not.toHaveBeenCalled();
    unmount();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});