import { User } from '../types';
import { auth, db, doc, getDoc, collection, query, where, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot } from '../firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const getEmail = (username: string) => {
  const clean = username.trim().toLowerCase();
  // If user entered something that looks like an email, use it directly
  if (clean.includes('@') && clean.includes('.')) return clean;
  // Otherwise, append our internal domain
  return `${clean}@macrometric.com`;
};

export const userService = {
  getUsers: async (): Promise<User[]> => {
    const path = 'users';
    try {
      const q = query(collection(db, path));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
    } catch (error: any) {
      console.error('getUsers error:', error.code, error.message);
      handleFirestoreError(error, OperationType.LIST, path);
      return [];
    }
  },

  updateUserPassword: async (userId: string, newPassword: string) => {
    const path = `users/${userId}`;
    try {
      await updateDoc(doc(db, 'users', userId), { password: newPassword });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  updateUserProfile: async (userId: string, profile: any) => {
    const path = `users/${userId}`;
    try {
      await updateDoc(doc(db, 'users', userId), { profile });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  updateUserMeals: async (userId: string, meals: any[]) => {
    const path = `users/${userId}`;
    try {
      await updateDoc(doc(db, 'users', userId), { meals });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  updateUserActivities: async (userId: string, activities: any[]) => {
    const path = `users/${userId}`;
    try {
      await updateDoc(doc(db, 'users', userId), { activities });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  toggleUserStatus: async (userId: string) => {
    const path = `users/${userId}`;
    try {
      const userDocSnap = await getDoc(doc(db, 'users', userId));
      if (!userDocSnap.exists()) return;
      const user = userDocSnap.data() as User;
      const currentStatus = user.status || 'active';
      await updateDoc(doc(db, 'users', userId), { status: currentStatus === 'active' ? 'paused' : 'active' });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  deleteUser: async (userId: string) => {
    const path = `users/${userId}`;
    try {
      await deleteDoc(doc(db, 'users', userId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  authenticate: async (username: string, password: string): Promise<User | null> => {
    try {
      console.log(`[AUTH] Attempting login for: ${username}`);
      const email = getEmail(username);
      console.log(`[AUTH] Using email: ${email}`);
      
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const userId = userCredential.user.uid;
      console.log(`[AUTH] Success for ${username}, UID: ${userId}`);
      
      const userDocSnap = await getDoc(doc(db, 'users', userId));
      if (!userDocSnap.exists()) {
        console.warn(`[FIRESTORE] User ${username} authenticated but no document found. Auto-creating...`);
        const isDefaultAdmin = username.toLowerCase() === 'cmmc';
        const newUser: User = {
          id: userId,
          username,
          password,
          role: isDefaultAdmin ? 'admin' : 'user',
          status: 'active'
        };
        await setDoc(doc(db, 'users', userId), newUser);
        return newUser;
      }
      return { id: userDocSnap.id, ...userDocSnap.data() } as User;
    } catch (error: any) {
      console.error('[AUTH] Error code:', error.code);
      console.error('[AUTH] Error message:', error.message);
      if (error.code === 'auth/operation-not-allowed') {
        console.error('[AUTH] CRITICAL: Email/Password authentication is not enabled in the Firebase Console.');
      }
      throw error;
    }
  },

  createUser: async (username: string, password: string): Promise<User | null> => {
    try {
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters');
      }
      console.log(`Attempting registration for: ${username}`);
      let userId: string;
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, getEmail(username), password);
        userId = userCredential.user.uid;
        console.log(`Auth account created for ${username}, UID: ${userId}`);
      } catch (authError: any) {
        console.error('Registration auth error code:', authError.code);
        console.error('Registration auth error message:', authError.message);
        if (authError.code === 'auth/email-already-in-use') {
          console.log(`User ${username} already exists in Auth, attempting to sign in to sync Firestore...`);
          const userCredential = await signInWithEmailAndPassword(auth, getEmail(username), password);
          userId = userCredential.user.uid;
        } else {
          throw authError;
        }
      }
      
      const isDefaultAdmin = username.toLowerCase() === 'cmmc';

      const newUser: User = {
        id: userId,
        username,
        password,
        role: isDefaultAdmin ? 'admin' : 'user',
        status: 'active'
      };
      
      const path = `users/${userId}`;
      console.log(`Setting Firestore document at ${path}`);
      await setDoc(doc(db, 'users', userId), newUser);
      console.log(`Firestore document created for ${username}`);
      return newUser;
    } catch (error: any) {
      console.error('Registration error details:', {
        code: error.code,
        message: error.message,
        username
      });
      throw error;
    }
  },

  logout: async () => {
    await signOut(auth);
  }
};
