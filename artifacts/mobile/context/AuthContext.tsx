import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  useCallback,
  ReactNode,
} from "react";
import { Session, User } from "@supabase/supabase-js";
import {
  authService,
  UserProfile,
  UserEntitlement,
  SendOtpResult,
  VerifyOtpResult,
  GoogleSignInAuthResult,
  FeatureKey,
  FeatureAccessResult,
  checkFeatureAccess as checkAccess,
} from "../services/auth.service";
import { AuthAccessState } from "../types/auth";

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  entitlement: UserEntitlement | null;
  accessState: AuthAccessState;
  isAuthenticated: boolean;
  isGuest: boolean;
  isLoading: boolean;
  sendOTP: (email: string) => Promise<SendOtpResult>;
  verifyOTP: (email: string, token: string) => Promise<VerifyOtpResult>;
  signInWithGoogle: () => Promise<GoogleSignInAuthResult>;
  continueAsGuest: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  checkFeatureAccess: (feature: FeatureKey | string) => FeatureAccessResult;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [entitlement, setEntitlement] = useState<UserEntitlement | null>(null);
  const [accessState, setAccessState] = useState<AuthAccessState>("unauthenticated");
  const [isLoading, setIsLoading] = useState(true);

  const authGeneration = useRef(0);
  const googleSignInLockRef = useRef(false);

  // Load and refresh user profile and entitlement for authenticated users
  const loadUserData = useCallback(async (currentSession: Session | null) => {
    const generation = ++authGeneration.current;
    if (!currentSession?.user) {
      setProfile(null);
      setEntitlement(null);
      return;
    }

    try {
      const p = await authService.getUserProfile(currentSession.user.id);
      if (generation !== authGeneration.current) return;
      setProfile(p);

      const ent = await authService.checkWaitlistEntitlement(
        currentSession.user.id,
        currentSession.user.email || "",
      );
      if (generation !== authGeneration.current) return;
      setEntitlement(ent);
    } catch {
      // Continue gracefully even if network profile fetch fails
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user) {
      await loadUserData(session);
    }
  }, [session, loadUserData]);

  // Initial session & access state restoration
  useEffect(() => {
    let isMounted = true;

    async function initializeAuth() {
      try {
        const state = await authService.getAccessState();
        if (!isMounted) return;

        if (state.accessState === "authenticated" && state.session) {
          setSession(state.session);
          setUser(state.user);
          setAccessState("authenticated");
          // Decouple remote profile/entitlement fetch from app startup:
          // Releases native splash immediately; profile and entitlement update asynchronously in background
          void loadUserData(state.session);
        } else if (state.accessState === "guest") {
          setSession(null);
          setUser(null);
          setProfile(null);
          // Guest users never receive premium entitlement
          setEntitlement({ hasPremium: false, tier: "free", expiresAt: null });
          setAccessState("guest");
        } else {
          setSession(null);
          setUser(null);
          setProfile(null);
          setEntitlement(null);
          setAccessState("unauthenticated");
        }
      } catch {
        // Initialization failure handled gracefully
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void initializeAuth();

    // Subscribe to auth state updates
    const {
      data: { subscription },
    } = authService.onAuthStateChange(async (_event, newSession) => {
      if (!isMounted) return;

      if (newSession?.user) {
        setSession(newSession);
        setUser(newSession.user);
        setAccessState("authenticated");
        void loadUserData(newSession);
      } else {
        const generation = ++authGeneration.current;
        const isGuest = await authService.isGuestSession();
        if (!isMounted || generation !== authGeneration.current) return;
        if (isGuest) {
          setSession(null);
          setUser(null);
          setProfile(null);
          setEntitlement({ hasPremium: false, tier: "free", expiresAt: null });
          setAccessState("guest");
        } else {
          setSession(null);
          setUser(null);
          setProfile(null);
          setEntitlement(null);
          setAccessState("unauthenticated");
        }
      }
    });

    return () => {
      isMounted = false;
      authGeneration.current++;
      subscription?.unsubscribe();
    };
  }, [loadUserData]);

  const sendOTP = useCallback(async (email: string): Promise<SendOtpResult> => {
    return await authService.sendOTP(email);
  }, []);

  const verifyOTP = useCallback(
    async (email: string, token: string): Promise<VerifyOtpResult> => {
      const res = await authService.verifyOTP(email, token);
      if (res.success && res.session) {
        await authService.clearGuestSession();
        setSession(res.session);
        setUser(res.user || null);
        setAccessState("authenticated");
        await loadUserData(res.session);
      }
      return res;
    },
    [loadUserData],
  );

  const signInWithGoogle = useCallback(async (): Promise<GoogleSignInAuthResult> => {
    if (googleSignInLockRef.current) {
      return {
        success: false,
        session: null,
        user: null,
        error: "Google Sign-In is already in progress.",
      };
    }

    googleSignInLockRef.current = true;
    try {
      const res = await authService.signInWithGoogle();
      if (res.success && res.session) {
        await authService.clearGuestSession();
        setSession(res.session);
        setUser(res.user || null);
        setAccessState("authenticated");
        await loadUserData(res.session);
      }
      return res;
    } finally {
      googleSignInLockRef.current = false;
    }
  }, [loadUserData]);

  const continueAsGuest = useCallback(async () => {
    authGeneration.current++;
    await authService.continueAsGuest();
    setSession(null);
    setUser(null);
    setProfile(null);
    setEntitlement({
      hasPremium: false,
      tier: "free",
      expiresAt: null,
    });
    setAccessState("guest");
  }, []);

  const signOut = useCallback(async () => {
    authGeneration.current++;
    try {
      await authService.signOut();
    } finally {
      setSession(null);
      setUser(null);
      setProfile(null);
      setEntitlement(null);
      setAccessState("unauthenticated");
    }
  }, []);

  const checkFeatureAccessMethod = useCallback(
    (feature: FeatureKey | string): FeatureAccessResult => {
      return checkAccess(accessState, entitlement, feature);
    },
    [accessState, entitlement],
  );

  const isAuthenticated = accessState === "authenticated" && Boolean(session && user);
  const isGuest = accessState === "guest";

  const value: AuthContextValue = {
    session,
    user,
    profile,
    entitlement,
    accessState,
    isAuthenticated,
    isGuest,
    isLoading,
    sendOTP,
    verifyOTP,
    signInWithGoogle,
    continueAsGuest,
    signOut,
    refreshProfile,
    checkFeatureAccess: checkFeatureAccessMethod,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
