import { createContext } from 'react';
import type {
  AccountRoleType,
  AdminPublic,
  CustomerPublic,
} from '../types/api';

export interface AuthContextValue {
  token: string | null;
  roleType: AccountRoleType | null;
  customer: CustomerPublic | null;
  admin: AdminPublic | null;
  isInitializing: boolean;
  pendingAdminNotice: string | null;
  clearPendingAdminNotice: () => void;
  loginAsCustomer: (email: string, password: string) => Promise<void>;
  registerCustomerAccount: (payload: {
    email: string;
    password: string;
    full_name?: string;
  }) => Promise<void>;
  loginAsAdmin: (email: string, password: string) => Promise<void>;
  registerAdminApplication: (payload: {
    email: string;
    password: string;
    full_name?: string;
  }) => Promise<AdminPublic>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
