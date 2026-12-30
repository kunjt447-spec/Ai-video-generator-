import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  creditLedgerCol,
  db,
  favoritePromptsCol,
  generationsCol,
  googleProvider,
  handleFirestoreError,
  projectsCol,
  testFirestoreConnection,
  todayIsoDate,
} from '../lib/firebase';
import type {StudioToolId} from '../lib/studioConfig';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  plan: 'free' | 'creator' | 'studio';
  dailyCredits: number;
  monthlyCredits: number;
  creditsUsed: number;
  preferredLanguage: 'en' | 'hi';
  defaultAspectRatio: '16:9' | '9:16' | '1:1';
  lastResetDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudioProject {
  id: string;
  ownerId: string;
  title: string;
  toolId: StudioToolId;
  prompt: string;
  negativePrompt: string;
  style: string;
  cameraMovement: string;
  aspectRatio: '16:9' | '9:16' | '1:1';
  durationSec: number;
  quality: '720p' | '1080p' | '4k';
  status: 'draft' | 'queued' | 'storyboard_ready' | 'completed' | 'needs_config' | 'failed';
  saved: boolean;
  storyboardSummary: string;
  sceneCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GenerationRecord {
  id: string;
  ownerId: string;
  projectId: string;
  toolId: string;
  mode: 'video' | 'image' | 'voice' | 'storyboard' | 'music' | 'prompt_enhance';
  prompt: string;
  status: 'queued' | 'completed' | 'needs_config' | 'failed';
  creditsCharged: number;
  modelUsed: string;
  aspectRatio: string;
  durationSec: number;
  quality: string;
  outputSummary: string;
  errorMessage: string;
  createdAt?: Timestamp;
}

export interface FavoritePrompt {
  id: string;
  ownerId: string;
  title: string;
  prompt: string;
  toolId: string;
  style: string;
  createdAt?: Timestamp;
}

export interface CreditEntry {
  id: string;
  ownerId: string;
  action: string;
  delta: number;
  balanceAfter: number;
  note: string;
  createdAt?: Timestamp;
}

export interface StudioCapabilities {
  geminiConfigured: boolean;
  firebaseConfigured: boolean;
  services: {
    promptEnhance: {ready: boolean; model: string; tier: 'free' | 'paid'};
    storyboard: {ready: boolean; model: string; tier: 'free' | 'paid'};
    voiceTts: {ready: boolean; model: string; tier: 'free' | 'paid'};
    imageRender: {ready: boolean; model: string; tier: 'free' | 'paid'};
    videoRender: {ready: boolean; model: string; tier: 'free' | 'paid'};
    musicRender: {ready: boolean; model: string; tier: 'free' | 'paid'};
  };
  limits: {
    videoDurationNativeSec: {min: number; max: number; note: string};
    videoAspectRatiosNative: string[];
    videoResolutions: string[];
  };
}

export interface EditorAsset {
  id: string;
  name: string;
  type: 'image' | 'video' | 'audio';
  url: string;
  durationSec: number;
}

interface StudioContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  capabilities: StudioCapabilities | null;
  projects: StudioProject[];
  generations: GenerationRecord[];
  favorites: FavoritePrompt[];
  ledger: CreditEntry[];
  editorAssets: EditorAsset[];
  addEditorAsset: (asset: EditorAsset) => void;
  removeEditorAsset: (id: string) => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  apiFetch: (path: string, init?: RequestInit) => Promise<Response>;
  saveProject: (input: Omit<StudioProject, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string | null>;
  toggleProjectSaved: (projectId: string, nextSaved: boolean) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  recordGeneration: (input: Omit<GenerationRecord, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  chargeCredits: (amount: number, action: string, note: string) => Promise<boolean>;
  addFavoritePrompt: (title: string, prompt: string, toolId: string, style: string) => Promise<void>;
  deleteFavoritePrompt: (id: string) => Promise<void>;
  updatePreferences: (prefs: Partial<Pick<UserProfile, 'displayName' | 'preferredLanguage' | 'defaultAspectRatio'>>) => Promise<void>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({children}: {children: React.ReactNode}) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [capabilities, setCapabilities] = useState<StudioCapabilities | null>(null);

  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [generations, setGenerations] = useState<GenerationRecord[]>([]);
  const [favorites, setFavorites] = useState<FavoritePrompt[]>([]);
  const [ledger, setLedger] = useState<CreditEntry[]>([]);
  const [editorAssets, setEditorAssets] = useState<EditorAsset[]>([]);

  // Initial Firestore connectivity & server capabilities check
  useEffect(() => {
    void testFirestoreConnection();
    fetch('/api/capabilities')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setCapabilities(data as StudioCapabilities);
      })
      .catch(() => setCapabilities(null));
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setAuthError(null);
      if (!fbUser) {
        setProfile(null);
        setProjects([]);
        setGenerations([]);
        setFavorites([]);
        setLedger([]);
        setAuthReady(true);
        return;
      }

      // Bootstrap or fetch user profile
      const profileRef = doc(db, 'users', fbUser.uid);
      try {
        const snap = await getDoc(profileRef);
        const today = todayIsoDate();
        if (!snap.exists()) {
          const initial = {
            uid: fbUser.uid,
            displayName: (fbUser.displayName || 'Creator').slice(0, 100),
            email: (fbUser.email || '').slice(0, 180),
            photoURL: (fbUser.photoURL || '').slice(0, 500),
            plan: 'free' as const,
            dailyCredits: 20,
            monthlyCredits: 100,
            creditsUsed: 0,
            preferredLanguage: 'en' as const,
            defaultAspectRatio: '16:9' as const,
            lastResetDate: today,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(profileRef, initial);
          await addDoc(creditLedgerCol(), {
            ownerId: fbUser.uid,
            action: 'Daily starter grant',
            delta: 20,
            balanceAfter: 20,
            note: 'Free Starter daily credit allowance',
            createdAt: serverTimestamp(),
          });
        } else {
          const data = snap.data() as UserProfile;
          if (data.lastResetDate !== today && data.plan === 'free') {
            await updateDoc(profileRef, {
              dailyCredits: 20,
              lastResetDate: today,
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}`);
        } catch (wrapped) {
          console.warn(wrapped);
        }
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Subscribe to owner-scoped Firestore collections
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) setProfile(snap.data() as UserProfile);
      },
      (err) => {
        console.error('Profile listener error:', err);
      }
    );

    const unsubProjects = onSnapshot(
      query(projectsCol(), where('ownerId', '==', uid), orderBy('updatedAt', 'desc'), limit(40)),
      (snap) => {
        setProjects(snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<StudioProject, 'id'>)})));
      },
      (err) => {
        console.error('Projects listener error:', err);
      }
    );

    const unsubGens = onSnapshot(
      query(generationsCol(), where('ownerId', '==', uid), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => {
        setGenerations(snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<GenerationRecord, 'id'>)})));
      },
      (err) => {
        console.error('Generations listener error:', err);
      }
    );

    const unsubFavs = onSnapshot(
      query(favoritePromptsCol(), where('ownerId', '==', uid), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => {
        setFavorites(snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<FavoritePrompt, 'id'>)})));
      },
      (err) => {
        console.error('Favorites listener error:', err);
      }
    );

    const unsubLedger = onSnapshot(
      query(creditLedgerCol(), where('ownerId', '==', uid), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => {
        setLedger(snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<CreditEntry, 'id'>)})));
      },
      (err) => {
        console.error('Ledger listener error:', err);
      }
    );

    return () => {
      unsubProfile();
      unsubProjects();
      unsubGens();
      unsubFavs();
      unsubLedger();
    };
  }, [authReady, uid]);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not be completed.';
      setAuthError(msg.replace('Firebase: ', ''));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  const apiFetch = useCallback(async (url: string, init?: RequestInit) => {
    const headers = new Headers(init?.headers || {});
    if (!headers.has('Content-Type') && init?.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken();
      headers.set('Authorization', `Bearer ${token}`);
    }
    return fetch(url, {...init, headers});
  }, []);

  const addEditorAsset = useCallback((asset: EditorAsset) => {
    setEditorAssets((prev) => [asset, ...prev.slice(0, 24)]);
  }, []);

  const removeEditorAsset = useCallback((id: string) => {
    setEditorAssets((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const saveProject = useCallback(
    async (input: Omit<StudioProject, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<string | null> => {
      if (!auth.currentUser) return null;
      const path = 'projects';
      try {
        const ref = await addDoc(projectsCol(), {
          ownerId: auth.currentUser.uid,
          title: input.title.slice(0, 120) || 'Untitled Project',
          toolId: input.toolId,
          prompt: input.prompt.slice(0, 2000),
          negativePrompt: input.negativePrompt.slice(0, 500),
          style: input.style.slice(0, 60),
          cameraMovement: input.cameraMovement.slice(0, 60),
          aspectRatio: input.aspectRatio,
          durationSec: Math.min(60, Math.max(5, Number(input.durationSec) || 5)),
          quality: input.quality,
          status: input.status,
          saved: Boolean(input.saved),
          storyboardSummary: input.storyboardSummary.slice(0, 4000),
          sceneCount: Math.min(30, Math.max(0, Number(input.sceneCount) || 0)),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return ref.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    []
  );

  const toggleProjectSaved = useCallback(async (projectId: string, nextSaved: boolean) => {
    if (!auth.currentUser) return;
    const path = `projects/${projectId}`;
    try {
      await updateDoc(doc(db, 'projects', projectId), {
        saved: nextSaved,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }, []);

  const deleteProject = useCallback(async (projectId: string) => {
    if (!auth.currentUser) return;
    const path = `projects/${projectId}`;
    try {
      await deleteDoc(doc(db, 'projects', projectId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }, []);

  const recordGeneration = useCallback(
    async (input: Omit<GenerationRecord, 'id' | 'ownerId' | 'createdAt'>) => {
      if (!auth.currentUser) return;
      const path = 'generations';
      try {
        await addDoc(generationsCol(), {
          ownerId: auth.currentUser.uid,
          projectId: input.projectId.slice(0, 128),
          toolId: input.toolId.slice(0, 48),
          mode: input.mode,
          prompt: input.prompt.slice(0, 2000),
          status: input.status,
          creditsCharged: Math.min(500, Math.max(0, Number(input.creditsCharged) || 0)),
          modelUsed: input.modelUsed.slice(0, 80),
          aspectRatio: input.aspectRatio.slice(0, 16),
          durationSec: Math.min(300, Math.max(0, Number(input.durationSec) || 0)),
          quality: input.quality.slice(0, 16),
          outputSummary: input.outputSummary.slice(0, 3000),
          errorMessage: input.errorMessage.slice(0, 500),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    []
  );

  const chargeCredits = useCallback(
    async (amount: number, action: string, note: string): Promise<boolean> => {
      if (!auth.currentUser || !profile) return true; // Guest mode doesn't deduct DB credits
      if (amount <= 0) return true;
      if (profile.dailyCredits < amount) return false;

      const nextBalance = Math.max(0, profile.dailyCredits - amount);
      const userPath = `users/${auth.currentUser.uid}`;
      try {
        await updateDoc(doc(db, 'users', auth.currentUser.uid), {
          dailyCredits: nextBalance,
          creditsUsed: profile.creditsUsed + amount,
          updatedAt: serverTimestamp(),
        });
        await addDoc(creditLedgerCol(), {
          ownerId: auth.currentUser.uid,
          action: action.slice(0, 80),
          delta: -amount,
          balanceAfter: nextBalance,
          note: note.slice(0, 240),
          createdAt: serverTimestamp(),
        });
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, userPath);
      }
    },
    [profile]
  );

  const addFavoritePrompt = useCallback(
    async (title: string, prompt: string, toolId: string, style: string) => {
      if (!auth.currentUser) return;
      const path = 'favoritePrompts';
      try {
        await addDoc(favoritePromptsCol(), {
          ownerId: auth.currentUser.uid,
          title: title.slice(0, 100) || 'Saved Prompt',
          prompt: prompt.slice(0, 2000),
          toolId: toolId.slice(0, 48),
          style: style.slice(0, 60),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    []
  );

  const deleteFavoritePrompt = useCallback(async (id: string) => {
    if (!auth.currentUser) return;
    const path = `favoritePrompts/${id}`;
    try {
      await deleteDoc(doc(db, 'favoritePrompts', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }, []);

  const updatePreferences = useCallback(
    async (prefs: Partial<Pick<UserProfile, 'displayName' | 'preferredLanguage' | 'defaultAspectRatio'>>) => {
      if (!auth.currentUser) return;
      const path = `users/${auth.currentUser.uid}`;
      try {
        await updateDoc(doc(db, 'users', auth.currentUser.uid), {
          ...prefs,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    []
  );

  return (
    <StudioContext.Provider
      value={{
        user,
        profile,
        authReady,
        authBusy,
        authError,
        capabilities,
        projects,
        generations,
        favorites,
        ledger,
        editorAssets,
        addEditorAsset,
        removeEditorAsset,
        signInWithGoogle,
        signOut,
        apiFetch,
        saveProject,
        toggleProjectSaved,
        deleteProject,
        recordGeneration,
        chargeCredits,
        addFavoritePrompt,
        deleteFavoritePrompt,
        updatePreferences,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
}

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
