import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import authService from '../services/auth';
import mastersService from '../services/masters';
import { Bootstrap, Scope, User } from '../services/types';

interface AuthContextValue {
  user: User | null;
  masters: Bootstrap | null;
  loading: boolean;
  isAuthenticated: boolean;
  /** The My / Team view switch for managers and heads (PRD §3.4). */
  scope: Scope;
  setScope: (s: Scope) => void;
  /**
   * The ABM's side (QA round 4 #3): one login, switched between Pre-sales (prospects) and Post-sales (the customers
   * they are ABM for). Always 'PRE' / 'POST' for an ABM user; null for everyone else.
   */
  workMode: WorkMode | null;
  setWorkMode: (m: WorkMode) => void;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
  refreshMasters: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export type WorkMode = 'PRE' | 'POST';
const ABM_ROLES = ['ABM', 'ABM_MGR'];

function savedMode(): WorkMode {
  try {
    return localStorage.getItem('workMode') === 'POST' ? 'POST' : 'PRE';
  } catch {
    return 'PRE';
  }
}

const defaultScope = (u: User | null): Scope => {
  if (!u) return 'mine';
  if (u.role === 'ADMIN') return 'all';
  if ((u.role === 'MGR' || u.role === 'RM_HEAD') && (u.teamSize || 0) > 0)
    return 'team';
  return 'mine';
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [masters, setMasters] = useState<Bootstrap | null>(null);
  const [loading, setLoading] = useState(true);
  const [scope, setScopeState] = useState<Scope>('mine');
  const [mode, setMode] = useState<WorkMode>(savedMode);

  const loadSession = useCallback(async () => {
    const [me, boot] = await Promise.all([
      authService.me(),
      mastersService.bootstrap(),
    ]);
    setUser(me);
    setMasters(boot);
    const saved = sessionStorage.getItem('scope') as Scope | null;
    setScopeState(saved || defaultScope(me));
  }, []);

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      setLoading(false);
      return;
    }
    loadSession()
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, [loadSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await authService.login(email, password);
      localStorage.setItem('token', res.token);
      sessionStorage.removeItem('scope');
      await loadSession();
      return res.user;
    },
    [loadSession],
  );

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    sessionStorage.clear();
    setUser(null);
    setMasters(null);
    window.location.href = '/login';
  }, []);

  const setScope = useCallback((s: Scope) => {
    sessionStorage.setItem('scope', s);
    setScopeState(s);
  }, []);

  const setWorkMode = useCallback((m: WorkMode) => {
    try {
      localStorage.setItem('workMode', m);
    } catch {
      // remembered for this tab only
    }
    setMode(m);
  }, []);
  const workMode = user && ABM_ROLES.includes(user.role) ? mode : null;

  const refreshMasters = useCallback(async () => {
    setMasters(await mastersService.bootstrap());
  }, []);

  const value = useMemo(
    () => ({
      user,
      masters,
      loading,
      isAuthenticated: !!user,
      scope,
      setScope,
      workMode,
      setWorkMode,
      login,
      logout,
      refreshMasters,
    }),
    [
      user,
      masters,
      loading,
      scope,
      setScope,
      workMode,
      setWorkMode,
      login,
      logout,
      refreshMasters,
    ],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** Masters are loaded with the session; pages can rely on them after the auth gate. */
export function useMasters() {
  const { masters } = useAuth();
  return masters as Bootstrap;
}
