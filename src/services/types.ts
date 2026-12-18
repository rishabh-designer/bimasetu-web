/** DTOs returned by bimasetu-api. Field names mirror the backend convertors. */

export type Role =
  | 'EXEC'
  | 'MGR'
  | 'RM'
  | 'RM_HEAD'
  | 'CS'
  | 'ADMIN'
  | 'ABM'
  | 'ABM_MGR'
  | 'PAYMENT_DESK'
  | 'POST_PAYMENT_DESK'
  | 'ALL_PAYMENT_DESKS'
  | 'PLACEMENT'
  | 'PLACEMENT_HEAD';
export type WaitingOn = 'US' | 'CLIENT' | 'INSURER' | 'NONE';
export type LineStatus =
  | 'OPEN'
  | 'TIME_PENDING'
  | 'WON'
  | 'LOST'
  | 'NO_APPETITE'
  | 'DISQUALIFIED'
  | 'WITHDRAWN'
  | 'UNREACHABLE'
  /** System-set at KYC: the customer already had this product open; the enquiry is marked on that one. */
  | 'REVISIT';
export type TaskState =
  'ESCALATED' | 'OVERDUE' | 'DUE_TODAY' | 'UPCOMING' | 'DONE';
export type Scope = 'mine' | 'team' | 'all';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  roleName: string;
  title: string;
  productCategory?: string | null;
  designation?: string | null;
  regions: string[];
  managerId?: number | null;
  active: boolean;
  /** Active and has accepted the invite: the only people offered as an owner (QA 47). */
  canOwn?: boolean;
  teamSize?: number;
  home?:
    | 'home'
    | 'team'
    | 'admin'
    | 'abm'
    | 'abm-team'
    | 'payment-desk'
    | 'post-payment-desk';
}

export interface Product {
  id: number;
  name: string;
  category: string;
  productGroup: string;
  defaultRoute: 'DUA' | 'NON_DUA';
  isContractual: boolean;
  isLiability: boolean;
  questionTemplate: string | null;
}

export interface Insurer {
  id: number;
  name: string;
  apiIssuance: boolean;
  claimSettlementRatio?: string | null;
}

export interface Disposition {
  code: string;
  group: 'A' | 'B' | 'C';
  label: string;
  connected: boolean;
}

export interface StageDef {
  n: number;
  name: string;
  short: string;
  waitingOn: string;
}

export interface Bootstrap {
  products: Product[];
  insurers: Insurer[];
  reasons: { lost: string[]; park: string[]; disqualify: string[] };
  sources: string[];
  businessTypes: { code: string; name: string }[];
  funnelSteps: {
    position: number;
    step: string;
    priority: string;
    opensAt: OpensAt;
  }[];
  stages: StageDef[];
  statuses: {
    code: LineStatus;
    name: string;
    closed: boolean;
    userSettable: boolean;
  }[];
  dispositions: Disposition[];
  users: User[];
  salesGroups: { id: number; name: string; userIds: number[] }[];
  settings: Record<string, number>;
}

export interface LineListItem {
  id: number;
  code: string;
  product: string;
  productCategory: string;
  accountId: number;
  accountName: string;
  accountProvisional: boolean;
  opportunityId: number | null;
  opportunityCode: string | null;
  ownerId: number;
  ownerName: string;
  stage: number;
  stageName: string;
  status: LineStatus;
  statusName: string;
  route: 'DUA' | 'NON_DUA' | null;
  purchaseRoute?: 'OPS' | 'INSTANT' | null;
  waitingOn: WaitingOn;
  webPriority: 'P0' | 'P1' | 'P2' | 'P3' | null;
  source: string | null;
  daysInStage: number;
  createdAt?: string;
  /** A repeat website enquiry that joined this open opportunity (newest), else null. */
  lastEnquiryAt?: string | null;
  daysQuiet: number;
  callCount: number;
  attemptCount: number;
  assignedAt: string;
  updatedAt: string;
  version: number;
  why?: string;
  confirmedPremium?: number | null;
  selectedInsurer?: string | null;
}

export interface Task {
  id: number;
  code: string;
  title: string;
  taskClass: 'SLA' | 'FOLLOW_UP' | 'MANUAL' | 'CALL' | 'TODO';
  className: string;
  source: 'RULE' | 'CALL_OUTCOME' | 'MANUAL' | 'CONFIG';
  /** The Tasks master: a call task (Call Now) or a to-do (Mark done). */
  isCall: boolean;
  isTodo: boolean;
  configId: number | null;
  outcome: string | null;
  atStage: number | null;
  closeReason: string | null;
  missed: boolean;
  contactName: string | null;
  contactMobile: string | null;
  sharedWith: string | null;
  escalatesTo: string | null;
  lineStatus: string | null;
  /** Post-sales rule tasks: who they are for (v75). */
  role?: 'OWNER' | 'RM' | 'ABM' | null;
  ruleCode: string | null;
  state: TaskState;
  dueAt: string;
  escalateAt: string | null;
  doneAt: string | null;
  doneBySystem: boolean;
  overdueWorkingMinutes: number | null;
  ownerId: number;
  ownerName: string;
  ownerManagerId: number | null;
  lineId: number | null;
  lineCode: string | null;
  lineStage: number | null;
  productName: string | null;
  accountName: string | null;
  createdAt: string;
  /** A pre-sales task: the prospect it is for, and the ABM step it was made at. */
  prospectId?: number | null;
  prospectCode?: string | null;
  prospectPlace?: string | null;
  side?: 'PRE_SALES' | 'SALES';
}

export interface Activity {
  id: number;
  kind: string;
  title: string;
  detail: string | null;
  actorName: string | null;
  isSystem: boolean;
  at: string;
  lineId?: number | null;
  lineCode?: string | null;
  productName?: string | null;
}

export interface Question {
  key: string;
  label: string;
  kind: 'PICK' | 'NUM' | 'TEXT' | 'YN' | 'DATE' | 'COUNTS' | 'PINCODE';
  /** PINCODE: the question whose answer (a district) lists the pincodes. */
  filterBy?: string | null;
  options: string[] | null;
  /** A text answer that is a small form of its own (WC workers, project values, fire block), read as lines. */
  multiline?: boolean;
  dependsOn: string | null;
  /** The parent's answer that shows this follow-up ('Y' / 'N' or an option); 'Y' when null. */
  dependsValue?: string | null;
  section: string | null;
  position: number;
  /** Does not have to be answered for the requirement to be complete. */
  optional?: boolean;
}

export interface Quote {
  id: number;
  round: number;
  insurerId: number;
  insurerName: string;
  /** MANUAL: entered by hand on a Non-DUA opportunity (QA 18 re-quote) */
  source: 'RATER' | 'PLACEMENT' | 'MANUAL';
  /** Before GST. */
  premium: number | null;
  /** 18% GST on the premium (BK's figure when its rater gave one) and the premium with it. */
  gst?: number | null;
  totalPremium?: number | null;
  sumInsured: string | null;
  /** Priced before the requirement last changed (#61). */
  outOfDate?: boolean;
  /** Fetched from BK's rater (QA 33): BK's quote and this insurer's quote item, for BK's PDF / purchase flow. */
  bkQuoteUuid?: string | null;
  bkQuoteItemUuid?: string | null;
  /**
   * A quote file to view: DUA, BK's quote PDF (HDFC Ergo and Generali Central their own template, others BK's);
   * Non-DUA, the insurer's file placement received.
   */
  quoteFile?: boolean;
  status: 'QUOTED' | 'DECLINED' | 'SELECTED' | 'REJECTED';
  declineReason: string | null;
  realtimeIssuance: boolean;
  /** Placement's terms for the quote, and the placement QCR it came in. */
  terms?: string | null;
  placementQcrId?: number | null;
  deliveredAt: string;
  validUntil: string;
  expired: boolean;
  claimSettlementRatio: string | null;
}

export interface NextActionDef {
  code: string;
  label: string;
  disabledReason?: string;
}

export interface NextAction {
  tone: 'amber' | 'blue' | 'red' | 'neutral' | 'violet' | 'green';
  label: string;
  text: string;
  why: string;
  actions: NextActionDef[];
  /** a client's email reply on the card (MAIL_STEP_DONE marks it done) */
  mailInboundId?: number;
  /** the quote the client picked in their mail (Record confirmation preselects it) */
  quoteId?: number | null;
}

export interface Contact {
  id: number;
  accountId?: number;
  name: string;
  designation?: string | null;
  mobile: string | null;
  email: string | null;
  active?: boolean;
}

export interface LineWorkspace extends LineListItem {
  accountOwnerId: number;
  /** The customer's ABM (v75): co-owner with the RM from Payment Completed. */
  accountAbm: { id: number; name: string; how: string | null } | null;
  sourcedByAbmId: number | null;
  payment: { reference: string; amount: number | null; paidAt: string } | null;
  businessType: string;
  /** A renewal opportunity (business type RENEWAL): the policy it renews and what was fetched from last year. */
  renewal?: import('./renewals').RenewalBlock | null;
  opportunityType: string;
  questionTemplate: string | null;
  isContractual: boolean;
  statusReason: string | null;
  revisitAt: string | null;
  /** UTM attribution of the enquiry that created this opportunity; null when none was given. */
  opportunitySource?: SourceFields | null;
  /** How often the customer enquired again for this product while it was open (a revisit), and when last. */
  revisitCount?: number;
  lastRevisitAt?: string | null;
  closedAt: string | null;
  routeSwitched: boolean;
  routeSwitchReason: string | null;
  everConnected: boolean;
  lastDisposition: string | null;
  lastDispositionLabel: string | null;
  quoteRound: number;
  selectedInsurerId: number | null;
  selectedInsurerName: string | null;
  confirmedPremium: number | null;
  /** Post-payment desk (HDFC Ergo, Generali at Awaiting Policy Copy): the uploaded copy waiting for the RM's check. */
  policyCopy?: PolicyCopyView | null;
  /** Payment desk (route 1 · Offline, at 9–11): the payment request this opportunity is on, or what a new one starts from. */
  paymentDesk?: PaymentDeskBlock | null;
  /** The Queries tab: what Payment Ops / Post-payment Ops asked the owner, and the answers. */
  queries?: LineQuery[];
  /** the client's latest email reply as the email parser left it (its step is on the next-action card) */
  clientMail?: import('./mail').ClientMailCard | null;
  /** The line's Placement tab: the case placement works on this Non-DUA opportunity. */
  placementCase?: import('./placement').LinePlacementCase | null;
  /** The confirmed premium with GST: what the client pays, and what a recorded payment must be. */
  confirmedTotal?: number | null;
  targetPremium: number | null;
  /** BK's policy of a website purchase; the policy itself is read from BK (lines.policy). */
  bkPolicyId?: number | null;
  /** The picked insurer's L2 questions (in BK). */
  l2Status?: L2Status;
  stageEnteredAt: string;
  createdAt: string;
  previousOwnerName: string | null;
  contact: Contact | null;
  waitingOnWhy: string;
  stageTrack: {
    n: number;
    name: string;
    short: string;
    state: 'DONE' | 'CURRENT' | 'UPCOMING';
    visits: { enteredAt: string; leftAt: string | null }[];
  }[];
  nextAction: NextAction;
  /** The line's RFQ: the open one, else the latest (digital RFQ). */
  rfq: {
    id: number;
    code: string;
    status: 'DRAFT' | 'APPROVED' | 'AWAITING_REAPPROVAL' | 'SENT';
    currentVersion: number | null;
    lastSaved: { by: 'CUSTOMER' | 'RM'; name: string; at: string } | null;
  } | null;
  /** The rater's prices went out of date when the requirement changed (#61). */
  quotesOutOfDate?: boolean;
  /** Name / email typed on the website that differ from the contact on file (#65). */
  webContact?: { name: string | null; email: string | null } | null;
  requirement: {
    questions: Question[];
    answers: Record<string, string | null>;
    progress: {
      total: number;
      answered: number;
      missing: string[];
      complete: boolean;
      configured: boolean;
    };
    locked: boolean;
    /** A BK product: the requirement is BK's L1 form (BkL1Form), saved in BK. */
    bkForm?: boolean;
    /** BK's form as the edit form shows it (#64): the rows shown, follow-ups indented. */
    rows?:
      | {
          id: number;
          key: string;
          label: string;
          value: string | null;
          depth: number;
          required: boolean;
        }[]
      | null;
  };
  calls: {
    id: number;
    mode: string;
    switchResult: string | null;
    disposition: string;
    dispositionLabel: string;
    connected: boolean;
    callbackAt: string | null;
    durationSec: number | null;
    placedByName: string;
    at: string;
  }[];
  quotes: Quote[];
  quoteValidityDays: number;
  qcrs: {
    id: number;
    version: number;
    /** 1 for the first share of the round; later shares send quotes the client did not get yet. */
    shareNo: number;
    source: string;
    quoteIds: number[];
    sentHow: string;
    channel: string;
    sentByName: string;
    sentAt: string;
    /** BK's QCR PDF BimaSetu made and sent; null for placement's QCR (its own file) and QCRs sent before PDFs were kept. */
    fileName?: string | null;
    /** "Email it from here" was asked for but the email did not go: BK's reason. */
    emailError?: string | null;
    placementQcrId?: number | null;
  }[];
  tasks: Task[];
  activity: Activity[];
  accountContacts: Contact[];
  permissions: {
    canAct: boolean;
    canTakeOver: boolean;
    canHandBack: boolean;
    canReassign: boolean;
    canChangeStatus: boolean;
    /** A call can be made at every stage (feedback #7). */
    canCall: boolean;
    callKind: 'FIRST_CONTACT' | 'OUTCOME';
    readOnlyWhy: string;
  };
  instant: InstantPurchase | null;
  insurerBranch: string | null;
  accountCustomerType: CustomerType;
  missedCalls: number;
  callHoldStage: number | null;
}

/** Instant purchase on the insurer's own link (prototype §3 · feedback #10). */
export interface InstantPurchase {
  /** Sold through BK's own routes (insurer KYC, proposal and payment link in BK; payment and policy from BK). */
  viaBk?: boolean;
  bkKind?: 'CHOLA' | 'MAGMA' | 'DIGIT' | 'ICICI' | 'HDFC' | 'GENERALI' | null;
  /** HDFC Ergo: its own KYC page for the client (HDFC Pehchaan), when HDFC could not verify the KYC BK holds. */
  kycLink?: string | null;
  /** HDFC Ergo and Generali: paid on the insurer's payment gateway (flow routes 2–3). */
  gateway?: boolean;
  /** A new link may be made (none sent, it expired, or a payment on it failed); else view or resend the one sent. */
  canRenewLink?: boolean;
  paymentFailedAt?: string | null;
  insurerName: string;
  adapter: string;
  linkValidHours: number;
  needsDetails: boolean;
  returnsPolicy: boolean;
  paymentDetect: string;
  details: Record<string, string | null> | null;
  detailsAt: string | null;
  kycAt: string | null;
  proposalRef: string | null;
  link: string | null;
  linkAt: string | null;
  linkExpiresAt: string | null;
  linkExpired: boolean;
  hoursLeft: number;
  sentAt: string | null;
  sentChannel: string | null;
  sentTo: string | null;
  lastError: string | null;
  paidAt: string | null;
  paidAmount: number | null;
  paymentRef: string | null;
  policyNumber: string | null;
  policyIssuedAt: string | null;
  sharedAt: string | null;
  workerTypes: string[];
  switchReasons: string[];
  sandbox: boolean;
}

export type CustomerType = 'CO' | 'SOLE_GST' | 'SOLE_NOGST';

/** Commands return `{ line, ...result }`. */
export interface CommandResult {
  line: LineWorkspace;
  /** done, with something the user must know (e.g. the payment is recorded but the copy was not sent) */
  warning?: string;
  tasksCreated?: { id: number; title: string }[];
  openRequirement?: boolean;
  unreachable?: boolean;
  moved?: boolean;
  route?: string;
  switchedRoute?: boolean;
  limitReached?: boolean;
  decided?: boolean;
  error?: string;
}

export interface Account {
  id: number;
  code: string;
  legalName: string;
  tradeName: string | null;
  gstin: string | null;
  pan: string | null;
  city: string | null;
  state: string | null;
  industry: string | null;
  /** the client's pincode (Vaatun needs it: city and state come from it) */
  pincode?: string | null;
  ownerId: number;
  ownerName: string;
  isProvisional: boolean;
  abmId?: number | null;
  abmName?: string | null;
  abmHow?: string | null;
  abmAt?: string | null;
  updatedAt: string;
  /** List only: the owner's role, open opportunities, nearest renewal within 90 days. */
  ownerRoleName?: string | null;
  openLines?: number;
  renewalDue?: string | null;
  legalNamePrevious?: string | null;
  commAddress?: string | null;
  gstAddress?: string | null;
  /** OCR: read from the GST certificate (locked) · MANUAL: typed because OCR could not read it */
  gstAddressSource?: 'OCR' | 'MANUAL' | null;
  version?: number;
  kycVerifiedAt?: string | null;
  kycMethod?: string | null;
  /** 'BK': verified by the insurer's KYC on BK's website; the PAN, GSTIN and documents stay in BK. */
  kycSource?: string | null;
  bkCompanyId?: number | null;
  createdAt?: string;
  /** v75.32: fixes the KYC documents; editable only while provisional. */
  customerType?: CustomerType;
  customerTypeLabel?: string;
  kycDocuments?: string[];
  aadhaarLast4?: string | null;
  /** PAN and GSTIN show in full only to the owner, their manager and the Administrator. */
  idsMasked?: boolean;
  employees?: string | null;
  netRevenue?: number | null;
  insuranceExpense?: number | null;
  ebExpense?: number | null;
  groupName?: string | null;
  createdSource?: string;
  /** Set when the account was brought over from Vaatun: its policies, contacts and files are read from there. */
  vaatunAccountId?: number | null;
  /** Set when the account was brought over from LeadSquared (LSQ): the lead's Prospect ID. */
  lsqProspectId?: string | null;
  /** Where the account came from (the lead source); each opportunity keeps its own source too. */
  leadSource?: string | null;
  /** The account source: the UTMs of the visit that created it (Manual for Create opportunity), fixed at first KYC. */
  accountSource?: SourceFields | null;
}

/** UTM attribution (Source is utm_source or Manual). Device is Google's {device}: m mobile, t tablet, c computer. */
export interface SourceFields {
  source: string | null;
  medium: string | null;
  campaign: string | null;
  term: string | null;
  content: string | null;
  device: string | null;
}

/** An account's record in Vaatun, read live (GET /accounts/:id/vaatun). Links are fetched when a file is opened. */
export interface VaatunPolicy {
  id: number;
  reference: string;
  policyNumber: string | null;
  insurerName: string | null;
  productName: string | null;
  status: string | null;
  businessType: string | null;
  startDate: string | null;
  endDate: string | null;
  sumInsured: number | null;
  premium: number | null;
  insuredEntity: string | null;
}
export interface VaatunContact {
  name: string | null;
  designation: string | null;
  phone: string | null;
  email: string | null;
}
export interface VaatunFile {
  id: string;
  title: string | null;
  fileType: string | null;
  fileExt: string | null;
  createdAt: string | null;
}
export interface VaatunAccount {
  linked: boolean;
  found: boolean;
  vaatunAccountId: number | null;
  name?: string | null;
  policies: VaatunPolicy[];
  contacts: VaatunContact[];
  files: VaatunFile[];
}

export interface AccountDocument {
  id: number;
  docType: 'PAN' | 'GST_CERT' | 'AADHAAR';
  label: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  status: 'UPLOADED' | 'VERIFIED' | 'REPLACED';
  uploadedAt: string;
  uploadedByName: string | null;
  verifiedAt: string | null;
  ocrEngine: string | null;
}

/** The Compliance documents panel (feedback #13). */
export interface Compliance {
  customerType: CustomerType;
  customerTypeLabel: string;
  provisional: boolean;
  missing: string[];
  kycLine: string;
  identity: {
    docType: AccountDocument['docType'];
    label: string;
    onFile: boolean;
    number: string | null;
    document: AccountDocument | null;
    note: string;
  }[];
  uploads: AccountDocument[];
  mandate: null;
}

export interface Account360 {
  account: Account;
  compliance: Compliance;
  contacts: Contact[];
  /** v75: one opportunity is one product — each row is the opportunity's product line. */
  opportunities: LineListItem[];
  policies: any[];
  activity: Activity[];
  /** other accounts with this PAN (that this user can see): likely the same customer */
  samePan?: SamePanAccount[];
  permissions: {
    canEdit: boolean;
    canVerify: boolean;
    canEditCustomerType: boolean;
    /** the Administrator or a manager, when another account has this PAN */
    canMerge?: boolean;
  };
}

export interface SamePanAccount {
  id: number;
  code: string;
  legalName: string;
  gstin: string | null;
  /** false when the GSTIN fails its check character (a mistyped character) */
  gstinValid: boolean;
  verified: boolean;
  ownerName: string | null;
}

// ---------------------------------------------------------------- ABM pre-sales (v75)
export type ProspectStage =
  'PROSPECT' | 'MQL' | 'MEETING_SETUP' | 'MEETING_DONE' | 'HANDED_OFF';
export type ProspectBucket = 'NC' | 'TP' | 'NI';
export type Tone = 'neutral' | 'green' | 'amber' | 'red' | 'blue' | 'violet';

export interface Poc {
  name: string | null;
  mobile: string;
  designation?: string | null;
  email?: string | null;
}

export interface ProspectListItem {
  id: number;
  code: string;
  company: string;
  industry: string | null;
  dataSource: string | null;
  productId: number | null;
  productName: string | null;
  renewalDate: string | null;
  ownerId: number;
  ownerName: string;
  via: 'SINGLE' | 'BULK';
  stage: ProspectStage;
  stageName: string;
  bucket: ProspectBucket | null;
  bucketName: string | null;
  bucketFrom: ProspectStage | null;
  place: ProspectStage | ProspectBucket;
  placeName: string;
  tone: Tone;
  dnp: number;
  tpAt: string | null;
  tpWhy: string | null;
  reprospect: string | null;
  meetingAt: string | null;
  meetingMode: string | null;
  closeReason: string | null;
  closedAt: string | null;
  poc1: Poc;
  handedAt: string | null;
  enteredAt: string;
  createdAt: string;
  version: number;
}

export type ProspectAction =
  | 'CALL'
  | 'OUTREACH'
  | 'ATTEMPT'
  | 'BOOK'
  | 'RESCHEDULE'
  | 'CALL_OUTCOME'
  | 'TP_NOW'
  | 'TP_EDIT'
  | 'CLOSE'
  | 'REOPEN'
  | 'NEW_POC'
  | 'HANDOFF';

export interface ProspectDetail extends ProspectListItem {
  poc2: Poc | null;
  meetingWhere: string | null;
  mom: string | null;
  closeNote: string | null;
  closedByName: string | null;
  handedByName: string | null;
  handoffAccountId: number | null;
  stageTrack: {
    code: ProspectStage;
    name: string;
    state: 'done' | 'current' | 'parked' | 'todo';
  }[];
  nextAction: {
    tone: Tone;
    text: string;
    why: string;
    actions: { code: ProspectAction; label: string }[];
  };
  can: { work: boolean; reassign: boolean };
  /** Executives the manager can reassign to: their own team only. */
  reassignTo: { id: number; name: string }[];
  activity: {
    id: number;
    channel: string | null;
    title: string;
    detail: string | null;
    note: string | null;
    actorName: string | null;
    isSystem: boolean;
    at: string;
  }[];
  reschedules: {
    fromAt: string;
    toAt: string;
    why: string | null;
    at: string;
  }[];
  opportunities: LineListItem[];
  customer: {
    accountId: number;
    accountCode: string;
    name: string;
    isCustomer: boolean;
    ownerId: number;
    ownerName: string;
    ownerRole: Role;
    abmName: string | null;
  } | null;
}

export interface ProspectMeta {
  sources: string[];
  industries: string[];
  modes: string[];
  channels: { code: string; name: string }[];
  closeReasons: string[];
  reprospectReasons: string[];
  /** [code, label, hint] per stage ('prospect' | 'mql') and outcome ('contacted' | 'not') */
  dispositions: Record<string, Record<string, [string, string, string][]>>;
  callOutcomes: [string, string, string][];
  stages: { code: ProspectStage; name: string }[];
  buckets: Record<ProspectBucket, string>;
  dnpLimit: number;
}

export interface AbmHome {
  counts: Record<string, number>;
  meetings: ProspectListItem[];
  toBook: ProspectListItem[];
  toHandOff: ProspectListItem[];
  notConnected: ProspectListItem[];
  reprospect: ProspectListItem[];
  timePending: { month: string; label: string; items: ProspectListItem[] }[];
  fresh: ProspectListItem[];
  handedThisMonth: number;
  team?: {
    userId: number;
    name: string;
    counts: Record<string, number>;
    total: number;
  }[];
}

export interface HandedOffItem extends LineListItem {
  prospectId: number | null;
  prospectCode: string | null;
  sourcedBy: string | null;
  renewalDate: string | null;
  /** The progress the ABM follows after hand-off (feedback #9). */
  progress: {
    done: number;
    current: number;
    total: number;
    track: {
      n: number;
      short: string;
      state: 'DONE' | 'CURRENT' | 'UPCOMING';
    }[];
  };
  waitingOnWhy: string;
  lastStep: { title: string; at: string } | null;
  abmName: string | null;
}

// ---------------------------------------------------------------- lead masters (v75)
export type LeadOutcome = 'RR' | 'MGR' | 'MGR_NOTIFY';

export interface LeadTeam {
  id: number;
  name: string;
  active: boolean;
  managerId: number | null;
  managerName: string | null;
  productIds: number[];
  /** active: gets leads (an active user who has accepted the invite); invited: invite not accepted yet. */
  members: {
    userId: number;
    name: string;
    active: boolean;
    invited?: boolean;
  }[];
  nextIndex: number;
  nextUser: string | null;
  status: 'ACTIVE' | 'PAUSED' | 'INCOMPLETE';
}

export interface LeadValueGroup {
  id?: number;
  code: string;
  name: string;
  siCutoff: number | null;
  revCutoff: number | null;
  productIds: number[];
}

export interface LeadPriorityRule {
  id: number;
  active: boolean;
  field: 'si' | 'rev' | 'product' | 'pgroup';
  op: 'gte' | 'lt' | 'in' | 'notin';
  value: number | null;
  values: (string | number)[];
  effect: 'atleast' | 'raise';
  target: number | null;
  position: number;
}

export interface LeadMastersConfig {
  params: { id: 'si' | 'rev'; label: string }[];
  teams: LeadTeam[];
  groups: LeadValueGroup[];
  rules: Record<string, LeadOutcome>;
  combos: string[];
  outcomes: Record<LeadOutcome, string>;
  stages: { id: number; step: string; priority: number; opensAt: OpensAt }[];
  priorityRules: LeadPriorityRule[];
  salesTeam: {
    id: number;
    name: string;
    role: Role;
    active: boolean;
    invited?: boolean;
  }[];
}

export interface AssignResult {
  logic: 1 | 2;
  outcome: LeadOutcome;
  outcomeLabel: string;
  notify: boolean;
  classes: [string, 'L' | 'H'][] | null;
  reason: string;
  group: string | null;
  team: string | null;
  userId: number | null;
  who: string | null;
  sub?: string;
  note: string | null;
  /** Lead assignment found nobody; the Sales fallback user has it. */
  fallback?: boolean;
  /** Test a lead: a value left out because the product's website form never sends it (as live routing). */
  websiteNote?: string;
}

export interface PriorityResult {
  priority: string | null;
  base?: string;
  stage: string | null;
  steps: { ruleId: number; before: string; after: string }[];
  none?: boolean;
}

/** Where a website drop-off opens (decided 19 Oct). */
export type OpensAt =
  | 'NEW_LEAD'
  | 'DETAILS_CAPTURED'
  | 'DETAILS_CAPTURED_NON_DUA'
  | 'KYC'
  | 'KYC_DOCS';

export const OPENS_AT_LABEL: Record<OpensAt, string> = {
  NEW_LEAD: 'New Lead',
  DETAILS_CAPTURED: 'Details Captured',
  DETAILS_CAPTURED_NON_DUA: 'Details Captured · Non-DUA',
  KYC: 'KYC Details Requested / Purchase Requested',
  KYC_DOCS: 'KYC Details Requested · documents to verify',
};

/** One choice of a BK L1 question (own option or master-list row), with BK's id and stored value. */
export interface BkChoice {
  id: number | string | null;
  label: string;
  storedValue?: string | null;
  image?: string | null;
  /** A range that lets the customer type the exact amount (limit, turnover). */
  manual?: boolean;
  /** A work category's sub-categories. */
  subCategories?: { id: number | string; label: string }[];
}

/** A BK L1 question as BK's website draws it (GET /lines/:id/l1). */
export interface BkQuestion {
  id: number;
  label: string;
  type: string | null;
  optionType: string | null;
  schema: string | null;
  optional: boolean;
  section: number | null;
  sectionTitle: string | null;
  sequence: number | null;
  /** Shown when the parent's answerId equals this (BK's enableWhenParentAnswerIs). */
  when: string | null;
  group: { id: number; title: string | null; multiple: boolean } | null;
  prefix: string | null;
  toolTip: string | null;
  description: string | null;
  options: BkChoice[];
  children: BkQuestion[];
}

/** An answer kept the way BK's website saves it. */
export interface BkAnswer {
  answerId: any;
  answerText: any;
  storedValue?: any;
}

/** The picked insurer's L2 questions and answers, read from BK (GET /lines/:id/l2); the same tree as L1. */
export interface BkL2Form {
  available: boolean;
  insurerName?: string;
  productName?: string;
  questions?: BkQuestion[];
  answers?: Record<string, BkAnswer>;
  form?: { id: number | null; completed: boolean } | null;
  missing?: number[];
  status: L2Status;
  locked?: boolean;
  version: number;
}

/** Where the picked insurer's L2 questions stand: none, to answer, answered, or the answers rule it out. */
export type L2Status = 'NONE' | 'PENDING' | 'DONE' | 'NO_QUOTE' | null;

export interface BkL1Form {
  productId: number;
  productName: string;
  questions: BkQuestion[];
  answers: Record<string, BkAnswer>;
  form: {
    id: number;
    userId: number;
    companyId: number;
    productId: number;
    completed: boolean;
  } | null;
  missing: number[];
  locked: boolean;
  version: number;
  /** MLOP / FLOP: the extra form BK's website adds when there is no Machinery Breakdown / Fire policy. */
  extra: {
    kind: 'MLOP' | 'FLOP';
    trigger: number;
    title: string;
    sections: BkQuestion[][];
    answers: Record<string, Record<string, BkAnswer>>;
  } | null;
}

/** A BK policy as BK has it now (GET /lines/:id/policy). */
export interface BkPolicy {
  id: number;
  policyNumber: string | null;
  internalNumber: string | null;
  insurerName: string | null;
  premium: number | null;
  startDate: string | null;
  endDate: string | null;
  hasCopy: boolean;
  cancelled: boolean;
  /** Only when asked for: a short-lived link to the copy. */
  copyLink?: string | null;
  /** The RHL (risk held letter) BK made with the policy; its link only when asked for. */
  hasRhl?: boolean;
  rhlLink?: string | null;
}

/** The customer's latest BK quote as the website showed it (read from BK, not kept in BimaSetu). */
export interface WebsiteQuoteItem {
  quoteItemUuid: string;
  bkInsurerId: number | null;
  insurerId: number | null;
  insurerName: string;
  premium: number | null;
  gst: number | null;
  total: number | null;
  /** How far the customer went with this insurer. */
  progress: 'LINK_MADE' | 'PAYMENT_FAILED' | 'PAID' | null;
  progressAt: string | null;
  /** The insurer the customer went ahead with last. */
  selected: boolean;
}

export interface WebsiteQuote {
  quote: { quoteUuid: string; madeBy: string | null; formId: number | null; at: string | null } | null;
  items: WebsiteQuoteItem[];
}

/** The KYC BK holds for a company (GET /accounts/:id/bk-kyc). */
export interface BkCompanyKyc {
  companyId: number;
  companyName: string | null;
  pan: string | null;
  gstin: string | null;
  aadhaarLast4: string | null;
  soleProprietor: boolean;
  documents: { pan: boolean; gst: boolean; aadhaar: boolean };
  links?: { pan: string | null; gst: string | null; aadhaar: string | null };
  /** What an insurer's proposal reads besides the numbers. */
  hasDetails?: boolean;
  address?: string | null;
  pincode?: string | null;
  areaCode?: string | null;
  placeOfIncorporation?: string | null;
  incorporationDate?: string | null;
}

/** Buy online through BK: the KYC BK holds and what the insurer still needs. */
export interface BkBuyOnlineKyc {
  kyc: BkCompanyKyc | null;
  missing: string[];
  insurerName: string;
}

/** A KYC document saved in BK and read by BK's OCR (not on the company until the KYC is saved). */
export interface BkKycDocument {
  type: 'pan' | 'gst' | 'aadhaar';
  file: string;
  number: string | null;
  panFromGst: string | null;
  ocrRead: boolean;
}

/** The Post-payment desk's policy copy on an HDFC Ergo or Generali opportunity (flow routes 2–3). */
/** The values a reviewer approves for Vaatun's Draft policy (VaatunPolicySync.clean in the API). */
export interface VaatunValues {
  policyNumber: string | null;
  startDate: string | null;
  endDate: string | null;
  insuredName?: string | null;
  isHypothecated?: boolean;
  components: { name: string; sumInsured: number | null; expiryDate: string | null }[];
  instalments: {
    dueDate: string | null;
    paymentDate?: string | null;
    paymentMode?: string | null;
    groups: { componentNames: string[]; netPremium: number | null; taxAmount: number | null }[];
  }[];
  productType: string | null;
  insurerBranchId: number | null;
  pincode: string | null;
  industry: string | null;
}

export type VaatunAiStatus =
  | 'NOT_SENT'
  | 'WAITING_COPY'
  | 'SENDING'
  | 'QUEUED'
  | 'PROCESSING'
  | 'READY'
  | 'FAILED'
  | 'ERROR';

export type VaatunSyncStatus = 'REVIEW' | 'QUEUED' | 'RUNNING' | 'DONE' | 'NEEDS_ATTENTION' | 'SKIPPED' | 'SUPERSEDED';

/** GET /lines/:id/vaatun: the policy copy as Vaatun's AI Entry read it, and the values to approve. */
export interface VaatunReview {
  enabled: boolean;
  /** Why nothing goes to Vaatun here (not connected, or Send policies to Vaatun off in Masters → Vaatun); null when sent. */
  offReason?: string | null;
  sync: {
    id: number;
    route: 'DESK' | 'PORTAL' | 'INSURER_API';
    fileName: string | null;
    aiStatus: VaatunAiStatus;
    aiAttempts: number;
    failureCode: string | null;
    failureMessage: string | null;
    status: VaatunSyncStatus;
    step: string | null;
    lastError: string | null;
    attempts: number;
    vaatunAccountId: number | null;
    vaatunPolicyId: number | null;
    approvedAt: string | null;
    canReview: boolean;
    canFix: boolean;
    canRetry: boolean;
  } | null;
  values?: VaatunValues;
  read?: {
    policyNumber: string | null;
    startDate: string | null;
    insuredName: string | null;
    productName: string | null;
    /** Vaatun's product type id AI Entry matched the copy to */
    productTypeId: number | null;
    isHypothecated: boolean;
    accountName: string | null;
    accountIdentifier: string | null;
    accountGstNumbers: string[];
    accountMatchConfidence: number | null;
    keyInformation: string | null;
  } | null;
  bimasetu?: {
    policyNumber: string | null;
    startDate: string | null;
    endDate: string | null;
    insuredName: string | null;
    productName: string | null;
    productType: string | null;
    insurerName: string | null;
    insurerBranch: string | null;
    insurerBranchId: number | null;
    netPremium: number | null;
    tax: number | null;
    sumInsured: number | null;
    businessType: 'New' | 'Renewal';
    previousPolicyId: number | null;
  };
  account?: {
    isNew: boolean;
    matches: number | null;
    accountType: 'CORPORATE' | 'RETAIL';
    name: string;
    pan: string | null;
    gstin: string | null;
    address: string | null;
    pincode: string | null;
    industry: string | null;
    gstinOnAccount: boolean | null;
  };
  missing?: string[];
  /** who the Draft is booked by / under / credited to; error: what is missing for it */
  crediting?: {
    names: { bookedBy?: string | null; bookedUnder?: string | null; businessCredit?: string | null } | null;
    error: string | null;
  } | null;
}

export interface PolicyCopyView {
  status: 'UPLOADED' | 'HELD' | null;
  fileName: string | null;
  policyNumber: string | null;
  startDate: string | null;
  endDate: string | null;
  uploadedByName: string | null;
  uploadedAt: string | null;
  reason: string | null;
  sentBackAt: string | null;
  hasBkPolicy: boolean;
  canUpload: boolean;
  canCheck: boolean;
  /** Record payment (insurer portal) · Send later: the copy is kept here to send */
  canSend?: boolean;
}

/** A desk's document on a query (the question or the answer); opened through lines.queryFile. Placement's: QueryFile in components/QueryFiles. */
export interface DeskQueryFile {
  fileName: string;
  contentType: string;
}

/** A desk's question to the owner on an opportunity (the Queries tab). */
export interface LineQuery {
  /** a number for Post-payment Ops (line_queries); 'PAY-…' for Payment Ops (on the payment request) */
  id: number | string;
  /** CUSTOMER: the client's question read from their email (the answer goes back on the mail thread) */
  team: 'POST_PAYMENT' | 'PAYMENT' | 'PLACEMENT' | 'CUSTOMER';
  teamLabel: string;
  /** the payment request (PAY-…) a Payment Ops query is on */
  ref: string | null;
  question: string;
  askedByName: string | null;
  askedAt: string | null;
  reply: string | null;
  repliedByName: string | null;
  repliedAt: string | null;
  waiting: boolean;
  canReply: boolean;
  /** the desks' files (Post-payment Ops, Payment Ops): with the question, and with the answer; opened through lines.queryFile */
  questionFiles?: DeskQueryFile[];
  answerFiles?: DeskQueryFile[];
  /** Placement's files: the desk's with the question, and the owner's with the answer */
  files?: { id: number; name: string; size: number | null }[];
  replyFiles?: { id: number; name: string; size: number | null }[];
  /** the answer can carry uploaded files (Placement queries); to the other desks, files are attached (AttachFiles) */
  canAttach?: boolean;
}

export interface PostPaymentDeskItem {
  id: number;
  code: string;
  accountId: number;
  accountName: string;
  product: string;
  insurer: string;
  ownerName: string | null;
  paidAt: string | null;
  paidAmount: number | null;
  waitingSince: string;
  hasBkPolicy: boolean;
  status: string;
  copy: {
    status: 'UPLOADED';
    fileName: string;
    policyNumber: string | null;
    uploadedAt: string;
    reason: string | null;
    /** how far Vaatun's AI Entry has read the copy */
    aiStatus?: VaatunAiStatus | null;
  } | null;
  /** a question waiting on the owner (it is then With the owner) */
  query?: { question: string; askedAt: string } | null;
}

/** A policy copy on its way to Vaatun (a Draft policy): to review (from the insurer's API), going, stopped or done. */
export interface VaatunDeskItem {
  syncId: number;
  id: number;
  code: string;
  accountId: number;
  accountName: string;
  product: string;
  insurer: string | null;
  ownerName: string | null;
  route: 'DESK' | 'PORTAL' | 'INSURER_API';
  aiStatus: VaatunAiStatus;
  status: VaatunSyncStatus;
  step: string | null;
  lastError: string | null;
  vaatunPolicyId: number | null;
  approvedAt: string | null;
  updatedAt: string;
}

export interface PostPaymentDesk {
  TO_ACT: PostPaymentDeskItem[];
  TO_REVIEW: PostPaymentDeskItem[];
  WITH_OWNER: PostPaymentDeskItem[];
  SENT: PostPaymentDeskItem[];
  VAATUN: VaatunDeskItem[];
}

export type PaymentMode = 'NEFT_RTGS' | 'PAYMENT_LINK' | 'CHEQUE' | 'PROFORMA';

/** A payment request (PAY-…) on the Payment desk (flow chart, route 1 · Offline). */
export interface PaymentRequestView {
  id: number;
  code: string;
  mode: PaymentMode;
  modeLabel: string;
  status: 'WITH_OPS' | 'QUERY' | 'DETAILS_SENT' | 'CHEQUE' | 'PAID' | 'CLOSED';
  amount: number;
  businessName: string;
  email: string;
  phone: string | null;
  branch: string | null;
  insurer: string | null;
  ownerName: string;
  accountId: number;
  accountName: string;
  switchReason: string | null;
  raisedAt: string;
  sentAt: string | null;
  paidAt: string | null;
  emailed: boolean;
  query: {
    question: string;
    askedByName: string;
    askedAt: string;
    reply: string | null;
    repliedAt: string | null;
    questionFiles?: DeskQueryFile[];
    replyFiles?: DeskQueryFile[];
  } | null;
  details: {
    link?: string;
    accountName?: string;
    bank?: string;
    accountNumber?: string;
    ifsc?: string;
    number?: string;
    fileName?: string;
    hasFile?: boolean;
  } | null;
  proof: { fileName: string; reference: string; amount: number } | null;
  history: Array<Record<string, any>>;
  lines: Array<{ id: number; code: string; product: string; stage: number; status: string }>;
  canAct: boolean;
  /** after Send payment details: whether the client was emailed, and what to do if not */
  emailNote?: string | null;
}

export interface PaymentDeskBlock {
  request: PaymentRequestView | null;
  canRaise: boolean;
  defaults: {
    businessName: string;
    email: string;
    phone: string;
    amount: number | null;
    branch: string;
    /** QA: BK's (Vaatun) branch picked from the insurer's list */
    branchVaatunId?: number | null;
  };
  combinable: Array<{ id: number; code: string; product: string; total: number | null }>;
  modes: Array<{ value: PaymentMode; label: string }>;
}

export interface PaymentDesk {
  TO_ACT: PaymentRequestView[];
  SENT: PaymentRequestView[];
  DONE: PaymentRequestView[];
}
