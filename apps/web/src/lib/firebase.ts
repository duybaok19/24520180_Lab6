import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword } from 'firebase/auth';
import type { Subscribe } from '../exercises/ex0-1-react19-auth/useAuthUser';
import type { PublicConfig } from '../homework/hw1-media-social/readPublicConfig';

// Firebase v10+ modular SDK (import theo từng hàm, tree-shakeable). Các giá trị cấu hình đều là công khai.
export function createFirebaseAuth(config: PublicConfig['firebase']) {
  const auth = getAuth(initializeApp(config));

  const subscribe: Subscribe = (listener) =>
    onAuthStateChanged(auth, (user) => {
      listener(user ? { uid: user.uid, email: user.email } : null);
    });

  async function getToken(): Promise<string> {
    const user = auth.currentUser;
    if (!user) throw new Error('Chưa đăng nhập');
    return user.getIdToken();
  }

  async function login(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(auth, email, password);
  }

  return { subscribe, getToken, login };
}
