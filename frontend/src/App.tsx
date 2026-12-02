import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { toast, Toaster } from 'sonner';
import { AppShell } from './components/AppShell';
import { ApiError, errorMessage, isNotFound } from './lib/api';
import { ContactPage } from './features/contacts/ContactPage';
import { ContactsPage } from './features/contacts/ContactsPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { DealPage } from './features/deals/DealPage';
import { DealsPage } from './features/deals/DealsPage';
import { OrganizationPage } from './features/organizations/OrganizationPage';
import { OrganizationsPage } from './features/organizations/OrganizationsPage';
import { PipelinePage } from './features/pipeline/PipelinePage';

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    // A failed refresh keeps the last data on screen, so say that it may be out of date (UI-4). A page with no
    // data shows the error itself, and a record that's gone shows "not found" (UI-5).
    onError: (error, query) => {
      if (query.state.data === undefined || isNotFound(error)) return;
      toast.error(`Couldn't load the latest data, so this page may be out of date. ${errorMessage(error)}`, {
        id: 'refresh-failed',
      });
    },
  }),
  defaultOptions: {
    queries: {
      // A missing record or a bad request won't fix itself, so only retry when the server couldn't be reached.
      retry: (failureCount, error) => error instanceof ApiError && error.status === 0 && failureCount < 2,
    },
  },
});

const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'organizations', element: <OrganizationsPage /> },
      { path: 'organizations/:id', element: <OrganizationPage /> },
      { path: 'contacts', element: <ContactsPage /> },
      { path: 'contacts/:id', element: <ContactPage /> },
      { path: 'deals', element: <DealsPage /> },
      { path: 'deals/:id', element: <DealPage /> },
      { path: 'pipeline', element: <PipelinePage /> },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster position="bottom-right" toastOptions={{ className: 'toast' }} />
    </QueryClientProvider>
  );
}
