import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile as updateAuthProfile,
  type User,
} from 'firebase/auth';
import { auth, firebaseReady, ownerEmail } from '@/lib/firebase';
import { ensureUserProfile, updateProfile, watchProfile, deleteAllUserData } from '@/services/firestore';
import type { ThemeName, UserProfile } from '@/lib/types';

interface AuthApi {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  configured: boolean;
  ownerEmail: string;
  /** Sign in with the password alone - the account email is configured. */
  enter: (password: string) => Promise<void>;
  /** First run: claim the account by choosing its password. */
  createPassword: (password: string) => Promise<void>;
  sendReset: () => Promise<void>;
  logout: () => Promise<void>;
  savePreferences: (patch: Partial<UserProfile>) => Promise<void>;
  changeDisplayName: (name: string, photoURL?: string | null) => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthApi | null>(null);

function applyTheme(theme: ThemeName) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(firebaseReady);

  useEffect(() => {
    if (!firebaseReady) return;
    return onAuthStateChanged(auth, async (next) => {
      setUser(next);
      if (next) {
        try {
          await ensureUserProfile({
            uid: next.uid,
            email: next.email ?? ownerEmail,
            displayName: next.displayName ?? '',
            photoURL: next.photoURL ?? null,
          });
        } catch (err) {
          console.error('Could not create the user profile document', err);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    return watchProfile(user.uid, (p) => {
      setProfile(p);
      if (p?.theme) applyTheme(p.theme);
    });
  }, [user]);

  const enter = useCallback(async (password: string) => {
    await signInWithEmailAndPassword(auth, ownerEmail, password);
  }, []);

  const createPassword = useCallback(async (password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, ownerEmail, password);
    const fallbackName = ownerEmail.split('@')[0];
    await updateAuthProfile(cred.user, { displayName: fallbackName });
    await ensureUserProfile({
      uid: cred.user.uid,
      email: ownerEmail,
      displayName: fallbackName,
      photoURL: null,
    });
  }, []);

  const sendReset = useCallback(async () => {
    await sendPasswordResetEmail(auth, ownerEmail);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    applyTheme('dark');
  }, []);

  const savePreferences = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (!user) return;
      if (patch.theme) applyTheme(patch.theme);
      setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
      await updateProfile(user.uid, patch);
    },
    [user],
  );

  const changeDisplayName = useCallback(
    async (name: string, photoURL?: string | null) => {
      if (!user) return;
      await updateAuthProfile(user, {
        displayName: name,
        ...(photoURL !== undefined ? { photoURL } : {}),
      });
      await updateProfile(user.uid, {
        displayName: name,
        ...(photoURL !== undefined ? { photoURL } : {}),
      });
    },
    [user],
  );

  const deleteAccount = useCallback(async () => {
    if (!user) return;
    await deleteAllUserData(user.uid);
    await deleteUser(user);
  }, [user]);

  const value = useMemo<AuthApi>(
    () => ({
      user,
      profile,
      loading,
      configured: firebaseReady,
      ownerEmail,
      enter,
      createPassword,
      sendReset,
      logout,
      savePreferences,
      changeDisplayName,
      deleteAccount,
    }),
    [
      user,
      profile,
      loading,
      enter,
      createPassword,
      sendReset,
      logout,
      savePreferences,
      changeDisplayName,
      deleteAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
