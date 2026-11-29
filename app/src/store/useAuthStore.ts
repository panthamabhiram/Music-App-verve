import { create } from 'zustand';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';

export interface AuthUser {
  id: string;
  username?: string | null;
  phone?: string | null;
  email?: string | null;
  display_name?: string | null;
  provider?: string;
}

const AUTH_KEY = 'verve-auth-session-v1';

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  devOtpHint: string | null;

  initAuth: () => Promise<void>;
  loginWithUsername: (username: string, password: string) => Promise<boolean>;
  registerWithUsername: (username: string, password: string, displayName?: string) => Promise<boolean>;
  sendMobileOtp: (phone: string) => Promise<boolean>;
  verifyMobileOtp: (phone: string, code: string) => Promise<boolean>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

function loadStoredSession(): { user: AuthUser | null; token: string | null } {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (raw) return JSON.parse(raw) as { user: AuthUser | null; token: string | null };
  } catch {
    // ignore
  }
  return { user: null, token: null };
}

function persistSession(user: AuthUser | null, token: string | null) {
  try {
    if (user && token) {
      localStorage.setItem(AUTH_KEY, JSON.stringify({ user, token }));
    } else {
      localStorage.removeItem(AUTH_KEY);
    }
  } catch {
    // ignore
  }
}

export const useAuthStore = create<AuthState>((set, get) => {
  const stored = loadStoredSession();

  return {
    user: stored.user,
    token: stored.token,
    loading: false,
    error: null,
    devOtpHint: null,

    clearError: () => set({ error: null }),

    initAuth: async () => {
      if (supabase) {
        supabase.auth.onAuthStateChange((_event, session) => {
          if (session?.user) {
            const u: AuthUser = {
              id: session.user.id,
              email: session.user.email,
              phone: session.user.phone,
              display_name:
                (session.user.user_metadata?.full_name as string) ||
                (session.user.user_metadata?.name as string) ||
                session.user.email?.split('@')[0] ||
                session.user.phone ||
                'Verve Member',
              provider: session.user.app_metadata?.provider || 'supabase',
            };
            persistSession(u, session.access_token);
            set({ user: u, token: session.access_token });
          }
        });

        const { data } = await supabase.auth.getSession();
        const session = data.session;
        if (session?.user) {
          const u: AuthUser = {
            id: session.user.id,
            email: session.user.email,
            phone: session.user.phone,
            display_name:
              (session.user.user_metadata?.full_name as string) ||
              (session.user.user_metadata?.name as string) ||
              session.user.email?.split('@')[0] ||
              session.user.phone ||
              'Verve Member',
            provider: session.user.app_metadata?.provider || 'supabase',
          };
          persistSession(u, session.access_token);
          set({ user: u, token: session.access_token });
          return;
        }
      }

      const token = get().token;
      if (!token) return;
      try {
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { user: AuthUser | null };
          if (data.user) {
            set({ user: data.user });
          } else {
            persistSession(null, null);
            set({ user: null, token: null });
          }
        }
      } catch {
        // offline fallback keeps stored user
      }
    },

    loginWithUsername: async (username, password) => {
      set({ loading: true, error: null });
      try {
        if (supabase && username.includes('@')) {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: username.trim(),
            password,
          });
          if (error) throw new Error(error.message);
          if (data.session && data.user) {
            const u: AuthUser = {
              id: data.user.id,
              email: data.user.email,
              display_name: data.user.email?.split('@')[0] || 'Verve Member',
              provider: 'supabase',
            };
            persistSession(u, data.session.access_token);
            set({ user: u, token: data.session.access_token, loading: false });
            return true;
          }
        }

        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = (await res.json()) as { access_token?: string; user?: AuthUser; detail?: string };
        if (!res.ok || !data.access_token || !data.user) {
          throw new Error(data.detail || 'Login failed');
        }
        persistSession(data.user, data.access_token);
        set({ user: data.user, token: data.access_token, loading: false });
        return true;
      } catch (err) {
        set({ loading: false, error: err instanceof Error ? err.message : 'Login failed' });
        return false;
      }
    },

    registerWithUsername: async (username, password, displayName) => {
      set({ loading: true, error: null });
      try {
        if (supabase && username.includes('@')) {
          const { data, error } = await supabase.auth.signUp({
            email: username.trim(),
            password,
            options: { data: { full_name: displayName || username.split('@')[0] } },
          });
          if (error) throw new Error(error.message);
          if (data.session && data.user) {
            const u: AuthUser = {
              id: data.user.id,
              email: data.user.email,
              display_name: displayName || data.user.email?.split('@')[0] || 'Verve Member',
              provider: 'supabase',
            };
            persistSession(u, data.session.access_token);
            set({ user: u, token: data.session.access_token, loading: false });
            return true;
          }
          set({ loading: false, error: 'Check your email to confirm signup, or sign in.' });
          return false;
        }

        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, displayName }),
        });
        const data = (await res.json()) as { access_token?: string; user?: AuthUser; detail?: string };
        if (!res.ok || !data.access_token || !data.user) {
          throw new Error(data.detail || 'Registration failed');
        }
        persistSession(data.user, data.access_token);
        set({ user: data.user, token: data.access_token, loading: false });
        return true;
      } catch (err) {
        set({ loading: false, error: err instanceof Error ? err.message : 'Registration failed' });
        return false;
      }
    },

    sendMobileOtp: async (phone) => {
      set({ loading: true, error: null, devOtpHint: null });
      try {
        if (supabase && isSupabaseConfigured) {
          const { error } = await supabase.auth.signInWithOtp({ phone: phone.trim() });
          if (error) {
            const msg = error.message.toLowerCase();
            // Fallback to FastAPI test OTP if Supabase Phone/SMS provider isn't enabled yet
            if (!msg.includes('provider') && !msg.includes('sms') && !msg.includes('phone') && !msg.includes('unsupported')) {
              throw new Error(error.message);
            }
          } else {
            set({ loading: false });
            return true;
          }
        }

        const res = await fetch('/api/auth/otp/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone }),
        });
        const data = (await res.json()) as { ok?: boolean; dev_otp?: string; detail?: string };
        if (!res.ok || !data.ok) {
          throw new Error(data.detail || 'Failed to send OTP');
        }
        set({ loading: false, devOtpHint: data.dev_otp || null });
        return true;
      } catch (err) {
        set({ loading: false, error: err instanceof Error ? err.message : 'Failed to send OTP' });
        return false;
      }
    },

    verifyMobileOtp: async (phone, code) => {
      set({ loading: true, error: null });
      try {
        if (supabase && isSupabaseConfigured && !get().devOtpHint) {
          const { data, error } = await supabase.auth.verifyOtp({
            phone: phone.trim(),
            token: code.trim(),
            type: 'sms',
          });
          if (error) throw new Error(error.message);
          if (data.session && data.user) {
            const u: AuthUser = {
              id: data.user.id,
              phone: data.user.phone,
              display_name: `Listener ${phone.slice(-4)}`,
              provider: 'supabase-phone',
            };
            persistSession(u, data.session.access_token);
            set({ user: u, token: data.session.access_token, loading: false, devOtpHint: null });
            return true;
          }
        }

        const res = await fetch('/api/auth/otp/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone, code }),
        });
        const data = (await res.json()) as { access_token?: string; user?: AuthUser; detail?: string };
        if (!res.ok || !data.access_token || !data.user) {
          throw new Error(data.detail || 'Invalid OTP');
        }
        persistSession(data.user, data.access_token);
        set({ user: data.user, token: data.access_token, loading: false, devOtpHint: null });
        return true;
      } catch (err) {
        set({ loading: false, error: err instanceof Error ? err.message : 'OTP verification failed' });
        return false;
      }
    },

    loginWithGoogle: async () => {
      if (!supabase) {
        set({
          error: 'Add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY to .env to enable 1-click Google Sign-In.',
        });
        return;
      }
      set({ loading: true, error: null });
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error) {
        set({ loading: false, error: error.message });
      }
    },

    logout: async () => {
      if (supabase) {
        await supabase.auth.signOut();
      }
      persistSession(null, null);
      set({ user: null, token: null, devOtpHint: null, error: null });
    },
  };
});
