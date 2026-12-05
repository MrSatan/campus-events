import {
  Role,
  type AuthSessionDto,
  type AuthUserDto,
  type LoginDto,
  type LogoutResponseDto,
  type RegisterDto,
} from '@campus-events/shared';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { type ApiClient } from '../lib/api-client';
import { useApiClient } from './ApiClientProvider';

export interface AuthContextValue {
  user: AuthUserDto | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  isStudent: boolean;
  isOrganizer: boolean;
  isAdmin: boolean;
  hasRole: (...roles: Role[]) => boolean;
  login: (dto: LoginDto) => Promise<AuthUserDto>;
  register: (dto: RegisterDto) => Promise<AuthUserDto>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
  client?: ApiClient;
  initialUser?: AuthUserDto | null;
  skipInitialRestore?: boolean;
}

/**
 * Manages authenticated session state in memory, restores sessions on load via `/api/auth/refresh`,
 * synchronizes single-flight token refresh callbacks, and exposes login/register/logout + role helpers.
 */
export function AuthProvider({
  children,
  client: providedClient,
  initialUser = null,
  skipInitialRestore = false,
}: AuthProviderProps) {
  const contextClient = useApiClient();
  const client = providedClient ?? contextClient;
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUserDto | null>(initialUser);
  const [isInitializing, setIsInitializing] = useState<boolean>(
    () => !skipInitialRestore && initialUser === null,
  );

  useEffect(() => {
    client.setSessionCallbacks({
      onRefreshed: (session) => {
        setUser(session.user);
      },
      onExpired: () => {
        setUser(null);
        queryClient.clear();
      },
    });

    return () => {
      client.setSessionCallbacks({});
    };
  }, [client, queryClient]);

  useEffect(() => {
    if (skipInitialRestore || initialUser !== null) {
      return undefined;
    }

    let isMounted = true;

    const restoreSession = async () => {
      try {
        const session = await client.refreshSessionSingleFlight();
        if (isMounted) {
          setUser(session?.user ?? null);
        }
      } finally {
        if (isMounted) {
          setIsInitializing(false);
        }
      }
    };

    void restoreSession();

    return () => {
      isMounted = false;
    };
  }, [client, initialUser, skipInitialRestore]);

  const applySession = useCallback(
    async (session: AuthSessionDto): Promise<AuthUserDto> => {
      client.setAccessToken(session.accessToken);
      await queryClient.invalidateQueries();
      setUser(session.user);
      return session.user;
    },
    [client, queryClient],
  );

  const login = useCallback(
    async (dto: LoginDto): Promise<AuthUserDto> => {
      const session = await client.request<AuthSessionDto>('/auth/login', {
        method: 'POST',
        body: dto,
        skipAuth: true,
        skipAuthRefresh: true,
        idempotencyKey: false,
      });
      return applySession(session);
    },
    [applySession, client],
  );

  const register = useCallback(
    async (dto: RegisterDto): Promise<AuthUserDto> => {
      const session = await client.request<AuthSessionDto>('/auth/register', {
        method: 'POST',
        body: dto,
        skipAuth: true,
        skipAuthRefresh: true,
      });
      return applySession(session);
    },
    [applySession, client],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      if (client.getAccessToken()) {
        await client.request<LogoutResponseDto>('/auth/logout', {
          method: 'POST',
          skipAuthRefresh: true,
          idempotencyKey: false,
        });
      }
    } catch {
      // Clear local client session even if server token already expired
    } finally {
      client.setAccessToken(null);
      setUser(null);
      queryClient.clear();
    }
  }, [client, queryClient]);

  const hasRole = useCallback(
    (...roles: Role[]): boolean => {
      if (!user) {
        return false;
      }
      return roles.includes(user.role);
    },
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isInitializing,
      isStudent: user?.role === Role.STUDENT,
      isOrganizer: user?.role === Role.ORGANIZER,
      isAdmin: user?.role === Role.ADMIN,
      hasRole,
      login,
      register,
      logout,
    }),
    [user, isInitializing, hasRole, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider.');
  }
  return context;
}
