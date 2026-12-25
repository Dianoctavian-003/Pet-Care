import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";

import {
  getSupabaseClient,
  supabase,
  supabaseConfigurationError,
} from "@/lib/supabase";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  role: "admin" | "user";
  isAdmin: boolean;
  isLoading: boolean;
  authError: string | null;
  authNotice: string | null;
  setAuthNotice: (message: string | null) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<"admin" | "user">("user");
  const [isLoading, setIsLoading] = useState(Boolean(supabase));
  const [authError, setAuthError] = useState<string | null>(
    supabaseConfigurationError,
  );
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let isMounted = true;
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (isMounted) {
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        setAuthError(null);
        setIsLoading(false);
      }
    });

    void supabase.auth
      .getSession()
      .then(({ data: sessionData, error }) => {
        if (error) {
          throw error;
        }
        if (isMounted) {
          setSession(sessionData.session);
          setUser(sessionData.session?.user ?? null);
          setIsLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setAuthError(
            error instanceof Error
              ? error.message
              : "Gagal memulihkan sesi pengguna.",
          );
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }

    let isMounted = true;
    void getSupabaseClient()
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!isMounted) {
          return;
        }
        if (error) {
          setRole("user");
          return;
        }
        setRole(data?.role === "admin" ? "admin" : "user");
      });

    return () => {
      isMounted = false;
    };
  }, [user]);

  const signOut = async () => {
    const { error } = await getSupabaseClient().auth.signOut();
    if (error) {
      throw error;
    }
    setAuthNotice("Berhasil keluar dari akun.");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        role,
        isAdmin: role === "admin",
        isLoading,
        authError,
        authNotice,
        setAuthNotice,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider.");
  }
  return context;
}
