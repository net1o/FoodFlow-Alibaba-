import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleAuthProvider,
} from '../lib/firebase.ts';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors.ts';
import type { SavedAddress, UserRole } from '../types/foodflow.ts';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  role: UserRole;
  assignedBranchId: string | null;
  savedAddresses: SavedAddress[];
  phone: string;
  signIn: () => Promise<User | null>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  saveProfileDetails: (phone: string, addresses: SavedAddress[]) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [role, setRole] = useState<UserRole>('customer');
  const [assignedBranchId, setAssignedBranchId] = useState<string | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [phone, setPhone] = useState('');

  useEffect(() => {
    let unsubPrivate: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (unsubPrivate) {
        unsubPrivate();
        unsubPrivate = undefined;
      }

      if (!nextUser) {
        setRole('customer');
        setAssignedBranchId(null);
        setSavedAddresses([]);
        setPhone('');
        setAuthReady(true);
        return;
      }

      const isBootAdmin =
        nextUser.email === BOOTSTRAPPED_ADMIN_EMAIL && nextUser.emailVerified;

      try {
        const userRef = doc(db, 'users', nextUser.uid);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid: nextUser.uid,
            displayName: nextUser.displayName || nextUser.email?.split('@')[0] || 'Guest',
            role: isBootAdmin ? 'super_admin' : 'customer',
            orgId: 'org-foodflow',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setRole(isBootAdmin ? 'super_admin' : 'customer');
        } else {
          const data = userSnap.data();
          const resolvedRole: UserRole = isBootAdmin
            ? 'super_admin'
            : ((data.role as UserRole) || 'customer');
          setRole(resolvedRole);
          setAssignedBranchId((data.branchId as string) || null);
        }

        const privRef = doc(db, 'users', nextUser.uid, 'private', 'profile');
        const privSnap = await getDoc(privRef);
        if (!privSnap.exists()) {
          await setDoc(privRef, {
            uid: nextUser.uid,
            email: nextUser.email || '',
            phone: '',
            addresses: [],
            updatedAt: serverTimestamp(),
          });
        }

        unsubPrivate = onSnapshot(
          privRef,
          (snap) => {
            if (snap.exists()) {
              const d = snap.data();
              setPhone((d.phone as string) || '');
              setSavedAddresses(Array.isArray(d.addresses) ? (d.addresses as SavedAddress[]) : []);
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, `users/${nextUser.uid}/private/profile`)
        );
      } catch (err) {
        console.error('Auth user sync warning:', err);
        setRole(isBootAdmin ? 'super_admin' : 'customer');
      } finally {
        setAuthReady(true);
      }
    });

    return () => {
      unsubAuth();
      if (unsubPrivate) unsubPrivate();
    };
  }, []);

  const signIn = useCallback(async () => {
    const result = await signInWithPopup(auth, googleAuthProvider);
    return result.user;
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  const getIdToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  }, []);

  const saveProfileDetails = useCallback(
    async (nextPhone: string, nextAddresses: SavedAddress[]) => {
      if (!auth.currentUser) return;
      const path = `users/${auth.currentUser.uid}/private/profile`;
      try {
        await updateDoc(doc(db, 'users', auth.currentUser.uid, 'private', 'profile'), {
          phone: nextPhone.slice(0, 40),
          addresses: nextAddresses.slice(0, 15),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        role,
        assignedBranchId,
        savedAddresses,
        phone,
        signIn,
        signOut,
        getIdToken,
        saveProfileDetails,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
