import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import {
  fetchVerifiedStaffProfile,
  signInStaff,
  signOutStaff,
} from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [staffProfile, setStaffProfile] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState('');

  const verifyAndSetUser = useCallback(async (nextSession) => {
    if (!nextSession?.user) {
      setSession(null);
      setUser(null);
      setStaffProfile(null);
      return;
    }

    try {
      const profile = await fetchVerifiedStaffProfile(nextSession.user);
      setSession(nextSession);
      setUser(nextSession.user);
      setStaffProfile(profile);
      setAuthError('');
    } catch (err) {
      await signOutStaff().catch(() => {});
      setSession(null);
      setUser(null);
      setStaffProfile(null);
      setAuthError(err.message || 'Staff verification failed.');
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (!active) return;
        if (error) {
          setAuthError(error.message);
          setLoading(false);
          return;
        }
        await verifyAndSetUser(data?.session || null);
        if (active) setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      verifyAndSetUser(nextSession || null).finally(() => {
        if (active) setLoading(false);
      });
    });

    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, [verifyAndSetUser]);

  const login = useCallback(async (email, password) => {
    setAuthError('');
    const result = await signInStaff(email, password);
    setSession(result.session);
    setUser(result.user);
    setStaffProfile(result.staffProfile);
    return result;
  }, []);

  const logout = useCallback(async () => {
    await signOutStaff();
    setSession(null);
    setUser(null);
    setStaffProfile(null);
    setAuthError('');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isSupabaseConfigured,
        session,
        user,
        staffProfile,
        loading,
        authError,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
