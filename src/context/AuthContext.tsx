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
  isRoleLoading: boolean;
  roleError: string | null;
  isLoading: boolean;
  authError: string | null;
  authNotice: string | null;
  setAuthNotice: (message: string | null) => void;
  signOut: () => Promise<void>;
}

interface LoadedRole {
  userId: string;
  accessToken: string;
  role: "admin" | "user";
  error: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loadedRole, setLoadedRole] = useState<LoadedRole | null>(null);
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
    const accessToken = session?.access_token;
    if (!user || !accessToken) {
      return;
    }

    let isMounted = true;
    const loadRole = async () => {
      try {
        const { data, error } = await getSupabaseClient()
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .maybeSingle();
        if (error) {
          throw error;
        }
        if (!data) {
          throw new Error("Role akun tidak ditemukan di tabel user_roles.");
        }
        if (isMounted) {
          setLoadedRole({
            userId: user.id,
            accessToken,
            role: data.role === "admin" ? "admin" : "user",
            error: null,
          });
        }
      } catch (error) {
        if (isMounted) {
          setLoadedRole({
            userId: user.id,
            accessToken,
            role: "user",
            error:
              error instanceof Error
                ? error.message
                : "Role akun gagal dimuat.",
          });
        }
      }
    };
    void loadRole();

    return () => {
      isMounted = false;
    };
  }, [session?.access_token, user]);

  const roleIsCurrent = Boolean(
    user &&
      session?.access_token &&
      loadedRole?.userId === user.id &&
      loadedRole.accessToken === session.access_token,
  );
  const role = roleIsCurrent && loadedRole ? loadedRole.role : "user";
  const isRoleLoading = Boolean(user && !roleIsCurrent);
  const roleError =
    roleIsCurrent && loadedRole ? loadedRole.error : null;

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
        isRoleLoading,
        roleError,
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
