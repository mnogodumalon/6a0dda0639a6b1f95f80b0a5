import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import KundenPage from '@/pages/KundenPage';
import KatzenPage from '@/pages/KatzenPage';
import ZusatzleistungenPage from '@/pages/ZusatzleistungenPage';
import BuchungenPage from '@/pages/BuchungenPage';
import PublicFormKunden from '@/pages/public/PublicForm_Kunden';
import PublicFormKatzen from '@/pages/public/PublicForm_Katzen';
import PublicFormZusatzleistungen from '@/pages/public/PublicForm_Zusatzleistungen';
import PublicFormBuchungen from '@/pages/public/PublicForm_Buchungen';
// <public:imports>
// </public:imports>
// <custom:imports>
const NeueBuchungPage = lazy(() => import('@/pages/intents/NeueBuchungPage'));
const BuchungVerwaltenPage = lazy(() => import('@/pages/intents/BuchungVerwaltenPage'));
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/6a0dd9cd59bfe72b0526feba" element={<PublicFormKunden />} />
              <Route path="public/6a0dd9d75a5c3e45627688e2" element={<PublicFormKatzen />} />
              <Route path="public/6a0dd9d89cd72d7f1a159ddc" element={<PublicFormZusatzleistungen />} />
              <Route path="public/6a0dd9d88c797da1036f56e3" element={<PublicFormBuchungen />} />
              {/* <public:routes> */}
              {/* </public:routes> */}
              <Route element={<Layout />}>
                <Route index element={<DashboardOverview />} />
                <Route path="kunden" element={<KundenPage />} />
                <Route path="katzen" element={<KatzenPage />} />
                <Route path="zusatzleistungen" element={<ZusatzleistungenPage />} />
                <Route path="buchungen" element={<BuchungenPage />} />
                <Route path="admin" element={<AdminPage />} />
                {/* <custom:routes> */}
                <Route path="intents/neue-buchung" element={<Suspense fallback={null}><NeueBuchungPage /></Suspense>} />
                <Route path="intents/buchung-verwalten" element={<Suspense fallback={null}><BuchungVerwaltenPage /></Suspense>} />
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}
