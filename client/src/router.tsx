import { createBrowserRouter } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { ChangesPage } from '@/pages/ChangesPage';
import { CrashPage } from '@/pages/CrashPage';
import { IncidentPage } from '@/pages/IncidentPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { ServicesPage } from '@/pages/ServicesPage';

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <CrashPage />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'incidents/:id', element: <IncidentPage /> },
      { path: 'changes', element: <ChangesPage /> },
      { path: 'services', element: <ServicesPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
