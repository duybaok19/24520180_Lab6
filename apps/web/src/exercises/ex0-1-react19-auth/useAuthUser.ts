import { useEffect, useState } from 'react';

export interface AuthUser {
  uid: string;
  email: string | null;
}

export type AuthListener = (user: AuthUser | null) => void;
export type Subscribe = (listener: AuthListener) => () => void;

export interface AuthState {
  user: AuthUser | null;
  loading: boolean;
}

export function useAuthUser(subscribe: Subscribe): AuthState {
  const [state, setState] = useState<AuthState>({ user: null, loading: true });

  useEffect(() => {
    return subscribe((user) => {
      setState({ user, loading: false });
    });
  }, [subscribe]);

  return state;
}