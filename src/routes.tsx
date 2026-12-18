import Account360Page from './pages/Accounts/Account360';
import AccountsPage from './pages/Accounts';
import AbmHomePage from './pages/AbmHome';
import AdminConsolePage from './pages/AdminConsole';
import HandedOffPage from './pages/HandedOff';
import HomePage from './pages/Home';
import LineWorkspacePage from './pages/LineWorkspace';
import MailReviewsPage from './pages/Mail/Reviews';
import MastersPage from './pages/Masters';
import OpportunitiesPage from './pages/Opportunities';
import ProspectDetailPage from './pages/ProspectDetail';
import ProspectsPage from './pages/Prospects';
import PostPaymentDeskPage from './pages/PostPaymentDesk';
import PaymentDeskPage from './pages/PaymentDesk';
import PlacementWorkbenchPage from './pages/Placement';
import PlacementCasePage from './pages/Placement/CaseDetail';
import PlacementMastersPage from './pages/Placement/Masters';
import PlacementReviewsPage from './pages/Placement/Reviews';
import PlacementReportsPage from './pages/Placement/Reports';
import RenewalsPage from './pages/Renewals';
import RfqConfiguratorPage from './pages/RfqConfigurator';
import RfqWorkspacePage from './pages/RfqWorkspace';
import TasksPage from './pages/Tasks';
import TeamHomePage from './pages/TeamHome';
import { Role } from './services/types';

export interface AppRoute {
  key: string;
  path: string;
  component: React.ComponentType;
  /** Every route carries a role guard (admin-web rule); empty = any signed-in user. */
  roles: Role[];
}

const ALL: Role[] = [];
/** ABM pre-sales (v75): the ABM team, and the Administrator who sees everything. */
const ABM: Role[] = ['ABM', 'ABM_MGR', 'ADMIN'];
/** The Placement desk (cases from approved RFQs, insurer masters). */
const PLACEMENT: Role[] = ['PLACEMENT', 'PLACEMENT_HEAD', 'ADMIN'];

export const appRoutes: AppRoute[] = [
  {
    key: 'home',
    path: '/home',
    component: HomePage,
    // QA 24: an ABM's post-sales home
    roles: ['EXEC', 'RM', 'CS', 'MGR', 'RM_HEAD', 'ABM', 'ABM_MGR'],
  },
  {
    key: 'team',
    path: '/team',
    component: TeamHomePage,
    roles: ['MGR', 'RM_HEAD'],
  },
  {
    key: 'admin',
    path: '/admin',
    component: AdminConsolePage,
    roles: ['ADMIN'],
  },
  {
    key: 'opps',
    path: '/opportunities',
    component: OpportunitiesPage,
    roles: ALL,
  },
  { key: 'accounts', path: '/accounts', component: AccountsPage, roles: ALL },
  {
    key: 'account',
    path: '/accounts/:id',
    component: Account360Page,
    roles: ALL,
  },
  // v75: an opportunity is one product; its workspace is the product line (id = the OP record)
  {
    key: 'opportunity',
    path: '/opportunities/:id',
    component: LineWorkspacePage,
    roles: ALL,
  },
  { key: 'tasks', path: '/tasks', component: TasksPage, roles: ALL },
  // renewals: RMs, RM heads and the Administrator (developer guide)
  {
    key: 'renewals',
    path: '/renewals',
    component: RenewalsPage,
    // QA 26: ABMs in post-sales mode, for the accounts they are the ABM for
    roles: ['RM', 'RM_HEAD', 'ADMIN', 'ABM', 'ABM_MGR'],
  },
  // Payment desk (route 1 · Offline, and Switch to Ops): the Administrator for now
  {
    key: 'paymentDesk',
    path: '/payment-desk',
    component: PaymentDeskPage,
    roles: ['ADMIN', 'PAYMENT_DESK', 'ALL_PAYMENT_DESKS'],
  },
  // Post-payment desk (HDFC Ergo, Generali): the Administrator for now
  {
    key: 'postPaymentDesk',
    path: '/post-payment-desk',
    component: PostPaymentDeskPage,
    roles: ['ADMIN', 'POST_PAYMENT_DESK', 'ALL_PAYMENT_DESKS'],
  },
  // the Placement desk: executives, the Placement Head and the Administrator
  { key: 'placement', path: '/placement', component: PlacementWorkbenchPage, roles: PLACEMENT },
  { key: 'placementCase', path: '/placement/cases/:id', component: PlacementCasePage, roles: PLACEMENT },
  { key: 'placementMasters', path: '/placement/masters', component: PlacementMastersPage, roles: PLACEMENT },
  // the email parser's review for Sales / RM (the API shows each user the mail of opportunities they can see)
  { key: 'mailReviews', path: '/mail/reviews', component: MailReviewsPage, roles: ['EXEC', 'MGR', 'RM', 'RM_HEAD', 'CS', 'ADMIN'] },
  { key: 'placementReviews', path: '/placement/reviews', component: PlacementReviewsPage, roles: PLACEMENT },
  { key: 'placementReports', path: '/placement/reports', component: PlacementReportsPage, roles: PLACEMENT },
  { key: 'abm', path: '/abm', component: AbmHomePage, roles: ABM },
  {
    key: 'handed',
    path: '/abm/handed-off',
    component: HandedOffPage,
    roles: ABM,
  },
  {
    key: 'prospects',
    path: '/prospects',
    component: ProspectsPage,
    roles: ABM,
  },
  {
    key: 'prospect',
    path: '/prospects/:id',
    component: ProspectDetailPage,
    roles: ABM,
  },
  // the digital RFQ: the RM's view of one RFQ, and the Admin's question configurator
  { key: 'rfq', path: '/rfqs/:id', component: RfqWorkspacePage, roles: ALL },
  {
    key: 'rfqconfig',
    path: '/rfq-config',
    component: RfqConfiguratorPage,
    roles: ['ADMIN'],
  },
  {
    key: 'masters',
    path: '/masters',
    component: MastersPage,
    roles: ['ADMIN', 'MGR', 'RM_HEAD', 'ABM_MGR'],
  },
];
