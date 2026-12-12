import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import type {
  AuthIdentity,
  AuthSession,
  LoginRequest,
  RegisterRequest,
} from '@social-network/contracts';
import {
  getStoredRefreshToken,
  login as requestLogin,
  logout as requestLogout,
  refreshSession,
  register as requestRegister,
  setSessionListener,
} from '../api/client';
import { AuthContext, type AuthContextValue } from './auth-context';

interface AuthProviderProps {
  children: ReactNode;
}

function identityFromSession(session: AuthSession): AuthIdentity {
  return {
    permissions: session.permissions,
    roles: session.roles,
    user: {
      email: session.user.email,
      id: session.user.id,
      username: session.user.username,
    },
  };
}

export function AuthProvider({ children }: AuthProviderProps): ReactElement {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [identity, setIdentity] = useState<AuthIdentity | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const applySession = useCallback((next: AuthSession): void => {
    setSession(next);
    setIdentity(identityFromSession(next));
  }, []);

  useEffect(() => {
    setSessionListener((next) => {
      setSession(next);
      setIdentity(next === null ? null : identityFromSession(next));
    });

    return () => {
      setSessionListener(null);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function restore(): Promise<void> {
      if (getStoredRefreshToken() === null) {
        if (!cancelled) {
          setIsLoading(false);
        }

        return;
      }

      try {
        const restored = await refreshSession();

        if (!cancelled) {
          applySession(restored);
        }
      } catch {
        // refreshSession already cleared the expired session.
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void restore();

    return () => {
      cancelled = true;
    };
  }, [applySession]);

  const login = useCallback(
    async (input: LoginRequest): Promise<void> => {
      const next = await requestLogin(input);

      applySession(next);
    },
    [applySession],
  );

  const register = useCallback(
    async (input: RegisterRequest): Promise<void> => {
      const next = await requestRegister(input);

      applySession(next);
    },
    [applySession],
  );

  const logout = useCallback(async (): Promise<void> => {
    await requestLogout();
    setSession(null);
    setIdentity(null);
  }, []);

  const refresh = useCallback(async (): Promise<AuthSession | null> => {
    try {
      const next = await refreshSession();

      applySession(next);

      return next;
    } catch {
      setSession(null);
      setIdentity(null);

      return null;
    }
  }, [applySession]);

  const user = identity === null ? null : identity.user;

  const value = useMemo<AuthContextValue>(
    () => ({
      applySession,
      identity,
      isLoading,
      login,
      logout,
      refresh,
      register,
      session,
      user,
    }),
    [applySession, identity, isLoading, login, logout, refresh, register, session, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
