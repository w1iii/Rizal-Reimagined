import { createBrowserRouter, isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { AppShell } from './AppShell';
import { JourneyPage } from '../features/journey/JourneyPage';
import { useDocumentTitle } from '../components/editorial/editorial';

function RouteError() {
  const error = useRouteError();
  useDocumentTitle('Something went wrong');
  const chunk = error instanceof Error && /dynamically imported module|Failed to fetch/i.test(error.message);
  return (
    <div className="wrap py-10">
      <p className="eyebrow">Archive error</p>
      <h1 id="page-heading" tabIndex={-1} className="text-3xl">
        {chunk ? 'This page could not be downloaded' : 'This page could not be shown'}
      </h1>
      <p className="measure">
        {chunk
          ? 'Part of the site failed to load, perhaps because of a network interruption or a new version being published.'
          : isRouteErrorResponse(error)
            ? `${error.status} ${error.statusText}`
            : 'An unexpected error occurred.'}
      </p>
      <div className="flex gap-3 flex-wrap">
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          Reload this page
        </button>
        <Link className="btn" to="/">
          Return to the journey
        </Link>
      </div>
    </div>
  );
}

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    hydrateFallbackElement: (
      <div className="wrap py-10" role="status">
        <p className="meta">Opening the archive…</p>
      </div>
    ),
    children: [
      { index: true, element: <JourneyPage /> },
      { path: 'biography', lazy: async () => ({ Component: (await import('../features/biography/BiographyPage')).BiographyPage }) },
      { path: 'works', lazy: async () => ({ Component: (await import('../features/works/WorksPage')).WorksPage }) },
      { path: 'works/:id', lazy: async () => ({ Component: (await import('../features/works/WorkPage')).WorkPage }) },
      { path: 'study', lazy: async () => ({ Component: (await import('../features/study/StudyPage')).StudyPage }) },
      { path: 'dilemmas', lazy: async () => ({ Component: (await import('../features/dilemmas/DilemmasPage')).DilemmasPage }) },
      { path: 'references', lazy: async () => ({ Component: (await import('../features/references/ReferencesPage')).ReferencesPage }) },
      { path: '*', lazy: async () => ({ Component: (await import('../features/NotFound')).NotFound }) },
    ].map((r) => ({ ...r, errorElement: <RouteError /> })),
  },
]);
