import { useCallback, useEffect, useRef, useState } from 'react';
import {
  areRoutesEqual,
  buildRouteUrl,
  extractHistoryDepth,
  extractHistoryPrevRoute,
  parseRouteFromSearch,
  type AppRoute,
  type HistoryNavState,
} from '../lib/routing';

function getCurrentRouteFromWindow(): AppRoute {
  if (typeof window === 'undefined') {
    return { kind: 'library' };
  }
  return parseRouteFromSearch(window.location.search);
}

export function useAppRoute() {
  const [route, setRoute] = useState<AppRoute>(() =>
    getCurrentRouteFromWindow(),
  );

  const routeRef = useRef<AppRoute>(route);
  const depthRef = useRef<number>(
    typeof window !== 'undefined'
      ? (extractHistoryDepth(window.history.state) ?? 0)
      : 0,
  );
  const prevRouteRef = useRef<AppRoute | null>(
    typeof window !== 'undefined'
      ? extractHistoryPrevRoute(window.history.state)
      : null,
  );
  const navTrailRef = useRef<Map<number, AppRoute>>(new Map());

  useEffect(() => {
    routeRef.current = route;
  }, [route]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const initialRoute = parseRouteFromSearch(window.location.search);
    const initialDepth = extractHistoryDepth(window.history.state) ?? 0;
    const initialPrevRoute = extractHistoryPrevRoute(window.history.state);
    depthRef.current = initialDepth;
    routeRef.current = initialRoute;
    prevRouteRef.current = initialPrevRoute;
    navTrailRef.current.set(initialDepth, initialRoute);
    if (initialDepth > 0 && initialPrevRoute) {
      navTrailRef.current.set(initialDepth - 1, initialPrevRoute);
    }

    if (extractHistoryDepth(window.history.state) === null) {
      const state: HistoryNavState = {
        ricetteNav: true,
        depth: initialDepth,
        prevRoute: initialPrevRoute,
      };
      try {
        window.history.replaceState(state, '', window.location.href);
      } catch {
        // Ignore history restrictions
      }
    }

    function handlePopState(event: PopStateEvent) {
      const nextRoute = parseRouteFromSearch(window.location.search);
      const poppedDepth = extractHistoryDepth(event.state);
      const nextDepth = poppedDepth ?? 0;
      const nextPrevRoute = extractHistoryPrevRoute(event.state);
      depthRef.current = nextDepth;
      routeRef.current = nextRoute;
      prevRouteRef.current = nextPrevRoute;
      navTrailRef.current.set(nextDepth, nextRoute);
      if (nextDepth > 0 && nextPrevRoute) {
        navTrailRef.current.set(nextDepth - 1, nextPrevRoute);
      }
      setRoute(nextRoute);
    }

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const pushRoute = useCallback((next: AppRoute) => {
    if (areRoutesEqual(routeRef.current, next)) {
      return;
    }

    const previous = routeRef.current;
    const nextDepth = depthRef.current + 1;
    depthRef.current = nextDepth;
    routeRef.current = next;
    prevRouteRef.current = previous;
    navTrailRef.current.set(nextDepth, next);
    setRoute(next);

    if (typeof window !== 'undefined') {
      const state: HistoryNavState = {
        ricetteNav: true,
        depth: nextDepth,
        prevRoute: previous,
      };
      const targetUrl = buildRouteUrl(next);
      try {
        window.history.pushState(state, '', targetUrl);
      } catch {
        // Ignore history restrictions
      }
      window.scrollTo({ top: 0 });
    }
  }, []);

  const replaceRoute = useCallback((next: AppRoute) => {
    const currentDepth = depthRef.current;
    routeRef.current = next;
    navTrailRef.current.set(currentDepth, next);
    setRoute(next);

    if (typeof window !== 'undefined') {
      const state: HistoryNavState = {
        ricetteNav: true,
        depth: currentDepth,
        prevRoute: prevRouteRef.current,
      };
      const targetUrl = buildRouteUrl(next);
      try {
        window.history.replaceState(state, '', targetUrl);
      } catch {
        // Ignore history restrictions
      }
    }
  }, []);

  const goBackOrFallback = useCallback(
    (fallback: AppRoute) => {
      const currentDepth = depthRef.current;
      const previousRoute =
        (currentDepth > 0 ? navTrailRef.current.get(currentDepth - 1) : null) ??
        prevRouteRef.current;

      if (
        typeof window !== 'undefined' &&
        currentDepth > 0 &&
        previousRoute &&
        areRoutesEqual(previousRoute, fallback)
      ) {
        window.history.back();
        return;
      }

      replaceRoute(fallback);
    },
    [replaceRoute],
  );

  const goBackFromShare = useCallback(() => {
    const currentDepth = depthRef.current;
    if (typeof window !== 'undefined' && currentDepth > 0) {
      for (let d = currentDepth - 1; d >= 0; d--) {
        const candidate = navTrailRef.current.get(d);
        if (candidate && candidate.kind !== 'share') {
          window.history.go(d - currentDepth);
          return;
        }
      }
    }
    replaceRoute({ kind: 'library' });
  }, [replaceRoute]);

  return {
    route,
    pushRoute,
    replaceRoute,
    goBackOrFallback,
    goBackFromShare,
  };
}
