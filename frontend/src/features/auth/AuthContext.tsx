import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { configureApiAuth } from "../../services/api";
import { demoLoginApi, loginApi, logoutApi, registerApi } from "../../services/authApi";
import type { LoginRequest, RegisterRequest, User } from "../../types/auth";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (payload: LoginRequest) => Promise<User>;
  demoLogin: (role?: "CLAIMS_PROCESSOR" | "SENIOR_REVIEWER") => Promise<User>;
  register: (payload: RegisterRequest) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_STORAGE_KEY = "expertdesk_auth_token";
const USER_STORAGE_KEY = "expertdesk_auth_user";

function readStoredSession(): { token: string | null; user: User | null } {
  try {
    const rawToken = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    const rawUser = sessionStorage.getItem(USER_STORAGE_KEY);
    if (!rawToken || !rawUser) return { token: null, user: null };
    return { token: rawToken, user: JSON.parse(rawUser) as User };
  } catch {
    return { token: null, user: null };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialSession] = useState(readStoredSession);
  const [user, setUser] = useState<User | null>(initialSession.user);
  const [token, setToken] = useState<string | null>(initialSession.token);
  const tokenRef = useRef<string | null>(initialSession.token);
  const queryClient = useQueryClient();

  const clearSession = useCallback(() => {
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    try {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    queryClient.clear();
  }, [queryClient]);

  useLayoutEffect(() => {
    configureApiAuth(() => tokenRef.current, clearSession);
  }, [clearSession]);

  const login = useCallback(async (payload: LoginRequest): Promise<User> => {
    const res = await loginApi(payload);
    tokenRef.current = res.access_token;
    setToken(res.access_token);
    setUser(res.user);
    try {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, res.access_token);
      sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
    } catch {
      // ignore storage errors
    }
    return res.user;
  }, []);

  const demoLogin = useCallback(
    async (
      role: "CLAIMS_PROCESSOR" | "SENIOR_REVIEWER" = "CLAIMS_PROCESSOR"
    ): Promise<User> => {
      const res = await demoLoginApi(role);
      tokenRef.current = res.access_token;
      setToken(res.access_token);
      setUser(res.user);
      try {
        sessionStorage.setItem(TOKEN_STORAGE_KEY, res.access_token);
        sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
      } catch {
        // ignore storage errors
      }
      return res.user;
    },
    []
  );

  const register = useCallback(async (payload: RegisterRequest): Promise<User> => {
    return registerApi(payload);
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      if (tokenRef.current) {
        await logoutApi();
      }
    } catch {
      // Stateless logout: always clear client session even if request fails
    } finally {
      clearSession();
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        login,
        demoLogin,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
