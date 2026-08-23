import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut as firebaseSignOut, 
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Check if Firebase configuration is provided
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

const isConfigured = !!(
  firebaseConfig.apiKey && 
  firebaseConfig.apiKey !== 'your_api_key' &&
  firebaseConfig.apiKey.trim() !== ''
);

let authInstance = null;
let firebaseApp = null;
let firestoreInstance = null;

if (isConfigured) {
  try {
    firebaseApp = initializeApp(firebaseConfig);
    authInstance = getAuth(firebaseApp);
    firestoreInstance = getFirestore(firebaseApp);
    console.log('Firebase auth & firestore initialized successfully');
  } catch (error) {
    console.error('Failed to initialize real Firebase. Falling back to local simulation.', error);
    authInstance = null;
    firestoreInstance = null;
  }
}

// SIMULATED LOCAL AUTHENTICATION DATABASE (FALLBACK)
const LOCAL_STORAGE_USERS_KEY = 'ntd_simulated_users';
const LOCAL_STORAGE_CURRENT_USER_KEY = 'ntd_simulated_current_user';

const getSimulatedUsers = () => {
  const users = localStorage.getItem(LOCAL_STORAGE_USERS_KEY);
  return users ? JSON.parse(users) : {};
};

const saveSimulatedUsers = (users) => {
  localStorage.setItem(LOCAL_STORAGE_USERS_KEY, JSON.stringify(users));
};

const getSimulatedCurrentUser = () => {
  const user = localStorage.getItem(LOCAL_STORAGE_CURRENT_USER_KEY);
  return user ? JSON.parse(user) : null;
};

const setSimulatedCurrentUser = (user) => {
  if (user) {
    localStorage.setItem(LOCAL_STORAGE_CURRENT_USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(LOCAL_STORAGE_CURRENT_USER_KEY);
  }
};

// Simulated State Listeners
const simulatedListeners = new Set();
const triggerSimulatedStateChange = (user) => {
  simulatedListeners.forEach(listener => {
    try {
      listener(user);
    } catch (e) {
      console.error('Error triggering simulated auth listener', e);
    }
  });
};

// EXPORTED AUTH INTERFACE
export const isLiveFirebase = isConfigured && authInstance !== null;
export const db = firestoreInstance;

export const signUp = async (email, password, displayName) => {
  if (isLiveFirebase) {
    const userCredential = await createUserWithEmailAndPassword(authInstance, email, password);
    if (displayName) {
      await updateProfile(userCredential.user, { displayName });
    }
    return userCredential.user;
  } else {
    // Simulated Signup
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const users = getSimulatedUsers();
        if (users[email.toLowerCase()]) {
          const err = new Error('The email address is already in use by another account.');
          err.code = 'auth/email-already-in-use';
          reject(err);
          return;
        }

        const newUser = {
          uid: 'sim-' + Math.random().toString(36).substr(2, 9),
          email: email.toLowerCase(),
          displayName: displayName || email.split('@')[0],
          emailVerified: true,
          isAnonymous: false,
          providerData: [],
          createdAt: new Date().toISOString()
        };

        users[email.toLowerCase()] = {
          ...newUser,
          password // In a simulated app, we store plain text in localStorage for simplicity
        };

        saveSimulatedUsers(users);
        setSimulatedCurrentUser(newUser);
        triggerSimulatedStateChange(newUser);
        resolve(newUser);
      }, 800); // Add fake delay for realism
    });
  }
};

export const signIn = async (email, password) => {
  if (isLiveFirebase) {
    const userCredential = await signInWithEmailAndPassword(authInstance, email, password);
    return userCredential.user;
  } else {
    // Simulated SignIn
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const users = getSimulatedUsers();
        const userRecord = users[email.toLowerCase()];

        if (!userRecord || userRecord.password !== password) {
          const err = new Error('Invalid email or password.');
          err.code = 'auth/invalid-credential';
          reject(err);
          return;
        }

        // Return user without password
        const { password: _, ...user } = userRecord;
        setSimulatedCurrentUser(user);
        triggerSimulatedStateChange(user);
        resolve(user);
      }, 800); // Fake delay
    });
  }
};

export const logOut = async () => {
  if (isLiveFirebase) {
    await firebaseSignOut(authInstance);
  } else {
    return new Promise((resolve) => {
      setTimeout(() => {
        setSimulatedCurrentUser(null);
        triggerSimulatedStateChange(null);
        resolve();
      }, 400);
    });
  }
};

export const subscribeToAuthChanges = (callback) => {
  if (isLiveFirebase) {
    return onAuthStateChanged(authInstance, callback);
  } else {
    simulatedListeners.add(callback);
    // Trigger immediately with current state
    const currentUser = getSimulatedCurrentUser();
    callback(currentUser);

    // Unsubscribe function
    return () => {
      simulatedListeners.delete(callback);
    };
  }
};

export const updateDisplayName = async (displayName) => {
  if (isLiveFirebase && authInstance.currentUser) {
    await updateProfile(authInstance.currentUser, { displayName });
    return authInstance.currentUser;
  } else {
    // Simulated update
    const user = getSimulatedCurrentUser();
    if (user) {
      user.displayName = displayName;
      setSimulatedCurrentUser(user);
      triggerSimulatedStateChange(user);
    }
    return user;
  }
};

