import { App as AntApp, ConfigProvider } from 'antd';
import { X } from 'lucide-react';
import { Suspense, lazy } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useParams,
} from 'react-router-dom';
import Layout from './components/Layout';
import { ToastContainer } from './components/Toast';
import { NetraBotCycle } from './components/NetraBotCycle';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PageCrumbProvider } from './context/PageCrumbContext';
import LoginPage from './pages/Login';
import GmailReturn, { mailGmailReturn } from './pages/Mail/GmailReturn';
import { homePath } from './pages/Login/operations';
import NotFoundPage from './pages/NotFound';
import PayPublicPage from './pages/PayPublic';
import RfqPublicPage from './pages/RfqPublic';
import SetPasswordPage from './pages/SetPassword';
import { AppRoute, appRoutes } from './routes';

/** Local dev only: the Peetal button gallery. The import sits behind DEV so it never ships. */
const ButtonGalleryPage = import.meta.env.DEV
  ? lazy(() => import('./pages/DevButtons'))
  : null;
/** Local dev only: example quote comparison reports (QCR-HANDOFF.md). */
const QcrExamplePage = import.meta.env.DEV
  ? lazy(() => import('./pages/QcrExample'))
  : null;
const QCR_EXAMPLE_ROUTE: AppRoute | null = QcrExamplePage && {
  key: 'qcr-example',
  path: '/placement/:qcrExample',
  component: QcrExamplePage,
  roles: ['PLACEMENT', 'PLACEMENT_HEAD', 'ADMIN'],
};
import './styles/antd-overrides.css';
import './styles/globals.css';
import './styles/tokens.css';
import { antdTheme } from './theme/antd';

function Guard({ route }: { route: AppRoute }) {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  // back from Google after Connect Gmail on an opportunity's Mail tab: say how it went, then show the page
  const mailBack = mailGmailReturn();
  if (mailBack) return <GmailReturn to={mailBack} />;
  if (route.roles.length && !route.roles.includes(user!.role))
    return <Navigate to={homePath(user!.home)} replace />;
  const Component = route.component;
  return <Component />;
}

/** Links from before v75 (/lines/:id, /pipeline) land on the opportunity screens. */
function LegacyLineRedirect() {
  const { id } = useParams();
  return <Navigate to={`/opportunities/${id}`} replace />;
}

function Main() {
  const { user, isAuthenticated } = useAuth();
  return (
    <PageCrumbProvider>
      <Layout>
        <Routes>
          <Route
            path="/login"
            element={
              isAuthenticated ? (
                <Navigate to={homePath(user?.home)} replace />
              ) : (
                <LoginPage />
              )
            }
          />
          {/* a one-time invite / reset link: open to anyone holding it */}
          <Route path="/set-password/:token" element={<SetPasswordPage />} />
          {/* the customer's RFQ link: no login, the token is the credential */}
          <Route path="/rfq/:token" element={<RfqPublicPage />} />
          {/* the client's payment link (Generali): no login, the token is the credential */}
          <Route path="/pay/:token" element={<PayPublicPage />} />
          <Route
            path="/"
            element={
              <Navigate
                to={isAuthenticated ? homePath(user?.home) : '/login'}
                replace
              />
            }
          />
          {appRoutes.map((r) => (
            <Route key={r.key} path={r.path} element={<Guard route={r} />} />
          ))}
          {ButtonGalleryPage && (
            <Route
              path="/dev/buttons"
              element={
                <Suspense fallback={null}>
                  <ButtonGalleryPage />
                </Suspense>
              }
            />
          )}
          {QCR_EXAMPLE_ROUTE && (
            <Route
              path={QCR_EXAMPLE_ROUTE.path}
              element={
                <Suspense fallback={null}>
                  <Guard route={QCR_EXAMPLE_ROUTE} />
                </Suspense>
              }
            />
          )}
          <Route path="/lines/:id" element={<LegacyLineRedirect />} />
          <Route
            path="/pipeline"
            element={<Navigate to="/opportunities" replace />}
          />
          <Route
            path="*"
            element={
              isAuthenticated ? (
                <NotFoundPage />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
        </Routes>
      </Layout>
    </PageCrumbProvider>
  );
}

/** Every modal's close button: the 12px X from Shubh's renewals welcome pop-up (its 28px box is in
    antd-overrides.css). */
const MODAL = { closeIcon: <X aria-hidden className="size-3" /> };

/** Every antd spinner (a loading table, a <Spin>): NetraBot waiting and searching, not antd's four dots. */
const SPIN = {
  indicator: (
    <span className="netra-spin">
      <NetraBotCycle size={40} label="Loading" />
    </span>
  ),
};

export default function App() {
  return (
    <ConfigProvider theme={antdTheme} spin={SPIN} modal={MODAL}>
      <AntApp>
        <BrowserRouter>
          <AuthProvider>
            <Main />
          </AuthProvider>
        </BrowserRouter>
        <ToastContainer />
      </AntApp>
    </ConfigProvider>
  );
}
