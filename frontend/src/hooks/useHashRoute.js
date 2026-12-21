import { useCallback, useEffect, useState } from 'react';

export const ROUTES = {
  LOGIN: '/login',
  DASHBOARD: '/dashboard',
  ONLINE: '/operaciones',
  TRANSFERS: '/transferencias',
  BATCH: '/batch',
};

const VALID_ROUTES = new Set(Object.values(ROUTES));

function parseHashRoute() {
  const raw = window.location.hash.replace(/^#/, '').split('?')[0];
  if (VALID_ROUTES.has(raw)) {
    return raw;
  }
  return ROUTES.DASHBOARD;
}

/**
 * Router ligero basado en hash (#/dashboard, #/operaciones, #/batch)
 * para mantener la vista al recargar (F5) y soportar Atrás/Adelante del navegador.
 */
export function useHashRoute() {
  const [route, setRoute] = useState(parseHashRoute);

  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, '', `#${ROUTES.DASHBOARD}`);
    }

    const onHashChange = () => {
      setRoute(parseHashRoute());
    };

    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextRoute) => {
    const target = VALID_ROUTES.has(nextRoute) ? nextRoute : ROUTES.DASHBOARD;
    if (window.location.hash !== `#${target}`) {
      window.location.hash = target;
    } else {
      setRoute(target);
    }
  }, []);

  return { route, navigate };
}
