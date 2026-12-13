import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  ApiClientError,
  fetchCurrentAdmin,
  fetchCurrentCustomer,
  loginAdmin,
  loginCustomer,
  registerAdmin,
  registerCustomer,
} from '../api/client';
import type {
  AccountRoleType,
  AdminPublic,
  CustomerPublic,
  StoredSession,
} from '../types/api';
import { AuthContext } from './auth-context';

const SESSION_STORAGE_KEY = 'stagepass_auth_session';

function readStoredSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (
      typeof parsed.token === 'string' &&
      (parsed.roleType === 'customer' || parsed.roleType === 'admin')
    ) {
      return { token: parsed.token, roleType: parsed.roleType };
    }
    return null;
  } catch {
    return null;
  }
}

function saveStoredSession(session: StoredSession | null): void {
  if (!session) {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialSession] = useState<StoredSession | null>(() => readStoredSession());
  const [token, setToken] = useState<string | null>(
    () => initialSession?.token ?? null,
  );
  const [roleType, setRoleType] = useState<AccountRoleType | null>(
    () => initialSession?.roleType ?? null,
  );
  const [customer, setCustomer] = useState<CustomerPublic | null>(null);
  const [admin, setAdmin] = useState<AdminPublic | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(
    () => Boolean(initialSession),
  );
  const [pendingAdminNotice, setPendingAdminNotice] = useState<string | null>(
    null,
  );

  const logout = useCallback(() => {
    saveStoredSession(null);
    setToken(null);
    setRoleType(null);
    setCustomer(null);
    setAdmin(null);
  }, []);

  useEffect(() => {
    if (!initialSession) {
      return;
    }

    let cancelled = false;
    async function hydrate() {
      if (!initialSession) {
        return;
      }
      try {
        if (initialSession.roleType === 'customer') {
          const profile = await fetchCurrentCustomer(initialSession.token);
          if (!cancelled) {
            setCustomer(profile);
            setAdmin(null);
          }
        } else {
          const profile = await fetchCurrentAdmin(initialSession.token);
          if (!cancelled) {
            setAdmin(profile);
            setCustomer(null);
          }
        }
      } catch {
        if (!cancelled) {
          logout();
        }
      } finally {
        if (!cancelled) {
          setIsInitializing(false);
        }
      }
    }

    hydrate();
    return () => {
      cancelled = true;
    };
  }, [initialSession, logout]);

  const loginAsCustomer = useCallback(async (email: string, password: string) => {
    const tokenRes = await loginCustomer({ email, password });
    const profile = await fetchCurrentCustomer(tokenRes.access_token);
    saveStoredSession({ token: tokenRes.access_token, roleType: 'customer' });
    setToken(tokenRes.access_token);
    setRoleType('customer');
    setCustomer(profile);
    setAdmin(null);
    setPendingAdminNotice(null);
  }, []);

  const registerCustomerAccount = useCallback(
    async (payload: { email: string; password: string; full_name?: string }) => {
      await registerCustomer(payload);
      await loginAsCustomer(payload.email, payload.password);
    },
    [loginAsCustomer],
  );

  const loginAsAdmin = useCallback(async (email: string, password: string) => {
    try {
      const tokenRes = await loginAdmin({ email, password });
      const profile = await fetchCurrentAdmin(tokenRes.access_token);
      saveStoredSession({ token: tokenRes.access_token, roleType: 'admin' });
      setToken(tokenRes.access_token);
      setRoleType('admin');
      setAdmin(profile);
      setCustomer(null);
      setPendingAdminNotice(null);
    } catch (error) {
      if (
        error instanceof ApiClientError &&
        error.status === 403 &&
        error.message.toLowerCase().includes('pending')
      ) {
        setPendingAdminNotice(error.message);
      }
      throw error;
    }
  }, []);

  const registerAdminApplication = useCallback(
    async (payload: { email: string; password: string; full_name?: string }) => {
      const created = await registerAdmin(payload);
      setPendingAdminNotice(
        `Your administrator application for ${created.email} is pending super_admin approval.`,
      );
      return created;
    },
    [],
  );

  const clearPendingAdminNotice = useCallback(() => {
    setPendingAdminNotice(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token,
        roleType,
        customer,
        admin,
        isInitializing,
        pendingAdminNotice,
        clearPendingAdminNotice,
        loginAsCustomer,
        registerCustomerAccount,
        loginAsAdmin,
        registerAdminApplication,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
