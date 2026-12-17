import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import type { Profile, UserRole } from '../types';

interface AuthContextValue {
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  updateOwnName: (fullName: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function resolveOrProvisionProfile(user: User): Promise<Profile | null> {
  const profileRef = doc(db, 'profiles', user.uid);
  const snap = await getDoc(profileRef);
  if (snap.exists()) {
    const data = snap.data();
    return {
      id: snap.id,
      full_name: String(data.full_name ?? ''),
      email: String(data.email ?? ''),
      role: data.role === 'owner' ? 'owner' : 'teacher',
      created_at: String(data.created_at ?? ''),
    };
  }

  // First-time sign-in (e.g., Google account): check authorized_users/{email} allowlist
  const email = user.email?.trim().toLowerCase();
  if (!email) return null;

  const allowSnap = await getDoc(doc(db, 'authorized_users', email));
  if (!allowSnap.exists()) {
    return null;
  }

  const allowData = allowSnap.data();
  const role: UserRole = allowData.role === 'owner' ? 'owner' : 'teacher';
  const fullName =
    String(allowData.full_name ?? '').trim() ||
    user.displayName?.trim() ||
    email.split('@')[0];

  const newProfile = {
    full_name: fullName,
    email: user.email ?? email,
    role,
    created_at: new Date().toISOString(),
  };

  await setDoc(profileRef, newProfile);
  return { id: user.uid, ...newProfile };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const loaded = await resolveOrProvisionProfile(user);
          setProfile(loaded);
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const loaded = await resolveOrProvisionProfile(cred.user);
    if (!loaded) {
      await firebaseSignOut(auth);
      throw new Error(
        `Your account (${cred.user.email}) is not authorized for STEP UP ACADEMY.`
      );
    }
    setProfile(loaded);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    try {
      const loaded = await resolveOrProvisionProfile(cred.user);
      if (!loaded) {
        const email = cred.user.email ?? 'unknown';
        await firebaseSignOut(auth);
        throw new Error(
          `Your Google account (${email}) is not authorized yet. Ask the academy administrator to add "${email.toLowerCase()}" to authorized_users in Firestore.`
        );
      }
      setProfile(loaded);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('offline') || msg.toLowerCase().includes('unavailable')) {
        await firebaseSignOut(auth);
        throw new Error(
          'Cannot reach Cloud Firestore. Make sure you have clicked "Create database" under Build → Firestore Database in your Firebase Console (stepup-32de8).'
        );
      }
      throw err;
    }
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setProfile(null);
  }, []);

  const updateOwnName = useCallback(
    async (fullName: string) => {
      if (!profile) return;
      const trimmed = fullName.trim();
      if (!trimmed) throw new Error('Name cannot be empty.');

      await updateDoc(doc(db, 'profiles', profile.id), {
        full_name: trimmed,
      });

      setProfile((prev) => (prev ? { ...prev, full_name: trimmed } : prev));
    },
    [profile]
  );

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        signIn,
        signInWithGoogle,
        signOut,
        updateOwnName,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
