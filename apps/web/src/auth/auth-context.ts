import { createContext } from 'react';
import type {
  AuthIdentity,
  AuthSession,
  LoginRequest,
  RegisterRequest,
  UserIdentity,
} from '@social-network/contracts';

export interface AuthContextValue {
  applySession: (session: AuthSession) => void;
  identity: AuthIdentity | null;
  isLoading: boolean;
  login: (input: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<AuthSession | null>;
  register: (input: RegisterRequest) => Promise<void>;
  session: AuthSession | null;
  user: UserIdentity | null;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
