/**
 * A tiny hash router. Enough for an extension popup; no dependency needed.
 * Never put secrets (passwords, phrases) in a path or query: the URL is visible
 * and may be kept in history.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

interface RouterValue {
  path: string;
  query: URLSearchParams;
  navigate(to: string, options?: { replace?: boolean }): void;
}

const RouterContext = createContext<RouterValue | null>(null);

function readHash(): { path: string; query: URLSearchParams } {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [path, search = ''] = raw.split('?');
  return { path: path || '/', query: new URLSearchParams(search) };
}

export function HashRouter({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState(readHash);

  useEffect(() => {
    const onChange = () => setLocation(readHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const target = `#${to}`;
    if (options?.replace) {
      window.history.replaceState(null, '', target);
      setLocation(readHash());
    } else if (window.location.hash !== target) {
      window.location.hash = to;
    } else {
      setLocation(readHash());
    }
  }, []);

  const value = useMemo(() => ({ ...location, navigate }), [location, navigate]);
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterValue {
  const value = useContext(RouterContext);
  if (!value) throw new Error('HashRouter is missing');
  return value;
}

export type RouteParams = Record<string, string>;

/** Matches "/send/result/:txId" style patterns. */
export function matchPath(pattern: string, path: string): RouteParams | null {
  const p = pattern.split('/').filter(Boolean);
  const a = path.split('/').filter(Boolean);
  if (p.length !== a.length) return null;
  const params: RouteParams = {};
  for (const [i, segment] of p.entries()) {
    const actual = a[i] ?? '';
    if (segment.startsWith(':')) params[segment.slice(1)] = decodeURIComponent(actual);
    else if (segment !== actual) return null;
  }
  return params;
}

export interface RouteDef {
  path: string;
  render: (params: RouteParams) => ReactNode;
}

export function Routes({ routes, fallback }: { routes: RouteDef[]; fallback: ReactNode }) {
  const { path } = useRouter();
  for (const route of routes) {
    const params = matchPath(route.path, path);
    if (params) return <>{route.render(params)}</>;
  }
  return <>{fallback}</>;
}

export function Redirect({ to }: { to: string }) {
  const { navigate } = useRouter();
  useEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);
  return null;
}
