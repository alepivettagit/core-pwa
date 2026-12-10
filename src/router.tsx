import React, { Suspense, lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { useAuth } from './core/context/AuthContext';
import { AppLayout } from './core/components/AppLayout';
import { HomeHub } from './core/components/HomeHub';

const AuthScreen = lazy(() =>
  import('./core/components/AuthScreen').then((m) => ({ default: m.AuthScreen }))
);
const ListeView = lazy(() =>
  import('./modules/liste/ListeView').then((m) => ({ default: m.ListeView }))
);
const ImpegniView = lazy(() =>
  import('./modules/impegni/ImpegniView').then((m) => ({ default: m.ImpegniView }))
);
const PortafoglioView = lazy(() =>
  import('./modules/portafoglio/PortafoglioView').then((m) => ({ default: m.PortafoglioView }))
);
const BenessereView = lazy(() =>
  import('./modules/benessere/BenessereView').then((m) => ({ default: m.BenessereView }))
);
const PalestraView = lazy(() =>
  import('./modules/palestra/PalestraView').then((m) => ({ default: m.PalestraView }))
);
const PesoView = lazy(() =>
  import('./modules/peso/PesoView').then((m) => ({ default: m.PesoView }))
);
const NutrizioneView = lazy(() =>
  import('./modules/nutrizione/NutrizioneView').then((m) => ({ default: m.NutrizioneView }))
);
const SettingsModal = lazy(() =>
  import('./core/components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);

const RouteFallback: React.FC = () => (
  <div className="min-h-[40dvh] w-full flex items-center justify-center bg-bg">
    <div className="w-8 h-8 rounded-2xl bg-surface-2 border border-border-strong flex items-center justify-center animate-pulse">
      <div className="w-3 h-3 rounded-full bg-primary" />
    </div>
  </div>
);

const withSuspense = (node: React.ReactNode) => (
  <Suspense fallback={<RouteFallback />}>{node}</Suspense>
);

/**
 * Route Guard: Protegge le rotte private richiedendo che l'utente sia autenticato con Firebase Auth.
 * Durante il controllo iniziale del token mostra uno skeleton pulito.
 */
const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-[100dvh] w-full flex items-center justify-center bg-bg">
        <div className="w-10 h-10 rounded-2xl bg-surface-2 border border-border-strong flex items-center justify-center animate-pulse">
          <div className="w-4 h-4 rounded-full bg-primary" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

/**
 * Route Guard: Reindirizza alla Home se l'utente è già loggato (evita di mostrare il form di login).
 */
const RedirectIfAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (user) return <Navigate to="/" replace />;

  return <>{children}</>;
};

/**
 * Mappa delle rotte dell'applicazione definita con createBrowserRouter.
 * Ogni rotta modulo è isolata e avvolta da Suspense.
 */
export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <RedirectIfAuth>
        {withSuspense(<AuthScreen />)}
      </RedirectIfAuth>
    ),
  },
  {
    path: '/register',
    element: (
      <RedirectIfAuth>
        {withSuspense(<AuthScreen />)}
      </RedirectIfAuth>
    ),
  },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      {
        index: true,
        element: <HomeHub />,
      },
      {
        path: 'liste',
        element: withSuspense(<ListeView />),
      },
      {
        path: 'impegni',
        element: withSuspense(<ImpegniView />),
      },
      {
        path: 'portafoglio',
        element: withSuspense(<PortafoglioView />),
      },
      {
        path: 'benessere',
        element: withSuspense(<BenessereView />),
      },
      {
        path: 'benessere/palestra',
        element: withSuspense(<PalestraView />),
      },
      {
        path: 'benessere/peso',
        element: withSuspense(<PesoView />),
      },
      {
        path: 'benessere/nutrizione',
        element: withSuspense(<NutrizioneView />),
      },
      {
        path: 'palestra',
        element: <Navigate to="/benessere/palestra" replace />,
      },
      {
        path: 'impostazioni',
        element: withSuspense(<SettingsModal />),
      },
      {
        path: '*',
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);
