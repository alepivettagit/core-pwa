import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { Unsubscribe } from 'firebase/firestore';
import { onAuthChange, logOut } from '../firebase/auth';
import {
  subscribeUserProfile,
  updateEnabledModules,
  updateThemePref,
  updateNickname,
  updatePinnedList as updatePinnedListDoc,
  updateAiFeatures as updateAiFeaturesDoc,
  updateBenessereFeatures as updateBenessereFeaturesDoc,
  updateHomeLayout as updateHomeLayoutDoc,
  createUserProfileIfMissing
} from '../firebase/userProfile';
import {
  UserProfile,
  ModuleId,
  ThemePreference,
  AiFeaturesConfig,
  resolveAiFeatures,
  BenessereFeaturesConfig,
  resolveBenessereFeatures,
  HomeCardConfig,
} from '../types';
import { clearDataCache } from '../lib/dataCache';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  enabledModules: ModuleId[];
  aiFeatures: AiFeaturesConfig;
  benessereFeatures: BenessereFeaturesConfig;
  updateModules: (modules: ModuleId[]) => Promise<void>;
  updateAiFeaturesConfig: (features: AiFeaturesConfig) => Promise<void>;
  updateBenessereFeaturesConfig: (features: BenessereFeaturesConfig) => Promise<void>;
  updateTheme: (theme: ThemePreference) => Promise<void>;
  updateName: (name: string) => Promise<void>;
  updatePinnedList: (listCode: string | null) => Promise<void>;
  updateHomeLayout: (layout: HomeCardConfig[]) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const EMPTY_MODULES: ModuleId[] = [];

/**
 * Provider globale che orchestra lo stato dell'autenticazione Firebase e la sincronizzazione
 * in tempo reale del profilo utente da Cloud Firestore.
 */
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let unsubscribeProfile: Unsubscribe | null = null;

    // Ascolta i cambiamenti di sessione (login, logout, refresh token)
    const unsubscribeAuth = onAuthChange(async (firebaseUser) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      setUser(firebaseUser);

      if (firebaseUser) {
        // Garantisce che il profilo esista anche in caso di login diretto
        await createUserProfileIfMissing(
          firebaseUser.uid,
          firebaseUser.email || '',
          firebaseUser.displayName || ''
        );

        if (!isMounted) return;

        // Iscrive un listener Firestore per ricevere aggiornamenti istantanei del profilo
        unsubscribeProfile = subscribeUserProfile(firebaseUser.uid, (p) => {
          setProfile(p);
          setLoading(false);
        });
      } else {
        clearDataCache();
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      isMounted = false;
      if (unsubscribeProfile) {
        unsubscribeProfile();
      }
      unsubscribeAuth();
    };
  }, []);

  const updateModules = useCallback(async (modules: ModuleId[]) => {
    if (!user) return;
    await updateEnabledModules(user.uid, modules);
  }, [user]);

  const updateTheme = useCallback(async (theme: ThemePreference) => {
    if (!user) return;
    await updateThemePref(user.uid, theme);
  }, [user]);

  const updateName = useCallback(async (name: string) => {
    if (!user) return;
    await updateNickname(user.uid, name);
  }, [user]);

  const updatePinnedList = useCallback(async (listCode: string | null) => {
    if (!user) return;
    const previousCode = profile?.pinnedListCode ?? null;
    setProfile((prev) => (prev ? { ...prev, pinnedListCode: listCode || null } : prev));
    try {
      await updatePinnedListDoc(user.uid, listCode);
    } catch (err) {
      setProfile((prev) => (prev ? { ...prev, pinnedListCode: previousCode } : prev));
      throw err;
    }
  }, [user, profile?.pinnedListCode]);

  const updateAiFeaturesConfig = useCallback(async (features: AiFeaturesConfig) => {
    if (!user) return;
    await updateAiFeaturesDoc(user.uid, features);
  }, [user]);

  const updateBenessereFeaturesConfig = useCallback(async (features: BenessereFeaturesConfig) => {
    if (!user) return;
    await updateBenessereFeaturesDoc(user.uid, features);
  }, [user]);

  const updateHomeLayout = useCallback(async (layout: HomeCardConfig[]) => {
    if (!user) return;
    const previousLayout = profile?.homeLayout;
    setProfile((prev) => (prev ? { ...prev, homeLayout: layout } : prev));
    try {
      await updateHomeLayoutDoc(user.uid, layout);
    } catch (err) {
      setProfile((prev) => (prev ? { ...prev, homeLayout: previousLayout } : prev));
      throw err;
    }
  }, [user, profile?.homeLayout]);

  const logout = useCallback(async () => {
    clearDataCache();
    await logOut();
  }, []);

  const enabledModules = profile?.enabledModules ?? EMPTY_MODULES;
  const aiFeatures = useMemo(
    () => resolveAiFeatures(profile?.aiFeatures),
    [profile?.aiFeatures]
  );
  const benessereFeatures = useMemo(
    () => resolveBenessereFeatures(profile?.benessereFeatures),
    [profile?.benessereFeatures]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      enabledModules,
      aiFeatures,
      benessereFeatures,
      updateModules,
      updateAiFeaturesConfig,
      updateBenessereFeaturesConfig,
      updateTheme,
      updateName,
      updatePinnedList,
      updateHomeLayout,
      logout,
    }),
    [user, profile, loading, enabledModules, aiFeatures, benessereFeatures, updateModules, updateAiFeaturesConfig, updateBenessereFeaturesConfig, updateTheme, updateName, updatePinnedList, updateHomeLayout, logout]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve essere utilizzato all\'interno di un AuthProvider');
  }
  return context;
};
