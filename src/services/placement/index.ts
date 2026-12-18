import type { QueryFile } from '../../components/QueryFiles';
import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';

export type { QueryFile };

const base = () => `${getApiBaseUrl()}/placement`;

/** JSON, or multipart ("data" holds the JSON, "files" the files) when there are files to send. */
function withFiles(data: object, files: File[]): object | FormData {
  if (!files.length) return data;
  const body = new FormData();
  body.append('data', JSON.stringify(data));
  files.forEach((f) => body.append('files', f));
  return body;
}

export type PlacementStage =
  | 'RFQ_REVIEW'
  | 'AWAITING_RM'
  | 'INSURER_SELECTION'
  | 'MARKET'
  | 'QUOTE_REVIEW'
  | 'QCR_DRAFT'
  | 'QCR_RELEASED'
  | 'REVISION_REQUESTED'
  | 'CLOSED';

export interface PlacementClock {
  slaId: string;
  touchpoint: string | null;
  ownerType: 'INTERNAL' | 'EXTERNAL' | null;
  dueAt: string | null;
  remainingMins: number | null;
  breached: boolean;
}

export interface PlacementCase {
  id: number;
  code: string;
  stage: PlacementStage;
  stageLabel: string;
  status: string;
  statusLabel: string;
  waitingOn: 'PLACEMENT' | 'RM' | 'INSURER' | 'NONE' | null;
  lineId: number;
  lineCode: string;
  opportunityId: number;
  accountId: number;
  accountName: string;
  productId: number;
  productName: string;
  timingLob: string | null;
  rfqId: number | null;
  rfqCode: string | null;
  rfqVersion: number;
  /** a ticket the desk opened by hand: its RFQ is an Excel and/or a link, not a digital RFQ */
  manual: boolean;
  businessType: 'NEW' | 'RENEWAL' | 'ROLLOVER';
  riskTier: 'PREFERRED' | 'NON_PREFERRED' | null;
  urgency: string | null;
  rmId: number;
  rmName: string;
  assigneeId: number | null;
  assigneeName: string | null;
  stageEnteredAt: string;
  openedAt: string;
  closedAt: string | null;
  outcome: string | null;
  outcomeLabel: string | null;
  escalatedAt: string | null;
  p1Reminders: number;
  clock: PlacementClock | null;
  /** the exclusive mandate, display-only: SIGNED, or REQUESTED while one is open */
  mandateState: 'REQUESTED' | 'SIGNED' | null;
  version: number;
}

export interface PlacementPerson {
  id: number;
  name: string;
  head: boolean;
}

export interface PlacementWorkbench {
  scope: 'mine' | 'unassigned' | 'all';
  canAssign: boolean;
  escalated: number;
  stages: { code: PlacementStage; label: string; count: number }[];
  cases: PlacementCase[];
  desk?: PlacementDesk;
}

/** The desk counts (PRD 9.5 Home), for the reader's own cases or, for the Head, every case. */
export interface PlacementDesk {
  total: number;
  insurer: number;
  rm: number;
  quotesToReview: number;
  dueToday: number;
  overdue: number;
  escalated: number;
  /** which open cases each count holds, so a desk card can narrow the queue to them */
  caseIds?: Record<PlacementDeskKey, number[]>;
}

export type PlacementDeskKey = 'insurer' | 'rm' | 'quotesToReview' | 'dueToday' | 'overdue';

export interface PlacementInboxItem {
  kind: 'QUOTE' | 'CLARIFICATION' | 'REVISION' | 'RM' | 'QCR_REVIEW';
  label: string;
  text: string;
  go: string;
  caseId: number;
  code: string;
  accountName: string;
  at: string;
}

type Count = { code: string; label: string; count: number };

export interface PlacementReport {
  range: { from: string; to: string };
  team: boolean;
  assigneeId: number | null;
  desk: PlacementDesk;
  pipeline: { active: number; closed: number; quoteSelected: number; lost: number; noAppetite: number; withdrawn: number; byStage: Count[] };
  sla: {
    within: number;
    breached: number;
    underHour: number;
    medianUsedPct: number | null;
    breachesByStage: Count[];
    ageing: Count[];
    quoteCollectionAgeing: Count[];
    qcrReleaseAgeing: Count[];
  };
  funnel: (Count & { pct: number })[];
  insurers: {
    id: number;
    name: string;
    approached: number;
    responded: number;
    quoted: number;
    usable: number;
    declined: number;
    clarification: number;
    inQcr: number;
    selected: number;
    avgResponseHours: number | null;
  }[];
  teamReport?: {
    people: { id: number | null; name: string; open: number; breached: number; escalated: number; awaitingRm: number; closed: number; quoteSelected: number; noAppetite: number }[];
    escalated: { caseId: number; code: string; accountName: string; assigneeName: string | null; stageLabel: string; overdueMins: number | null }[];
    businessMix: { code: string; count: number }[];
    products: { name: string; count: number }[];
    assignments: number;
    qcrsReleased: number;
    earlyReleases: number;
    noAppetiteRatePct: number;
    inboundMail: { status: string; count: number }[];
  };
}

export interface RfqSnapshot {
  /** a manual ticket's RFQ: the Excel the desk attached (uploads) and/or a link */
  manual?: boolean;
  uploads?: { id: number; name: string; size: number | null; mimeType: string }[];
  rfqLink?: string | null;
  rfqCode?: string;
  version?: number;
  approvedAt?: string;
  businessType?: string;
  questions?: { id?: string; questionId?: string; label?: string; text?: string; section?: string }[];
  answers?: Record<string, unknown>;
  expiringPolicy?: { number?: string | null; insurer?: string | null; expiry?: string | null; premium?: number | null } | null;
}


/** An open Non-DUA opportunity the desk can open a ticket on, with what the form fills in from it. */
export interface TicketOpportunity {
  lineId: number;
  lineCode: string;
  stage: number;
  accountId: number;
  accountName: string;
  accountCode: string | null;
  productId: number;
  productName: string;
  rmName: string;
  businessType: 'NEW' | 'RENEWAL' | 'ROLLOVER';
  renewalDate: string | null;
  incumbentInsurer: string | null;
  targetPremium: number | null;
}

export interface ManualTicketInput {
  lineId: number;
  businessType: 'NEW' | 'RENEWAL' | 'ROLLOVER';
  renewalDate?: string | null;
  incumbentInsurer?: string | null;
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
  targetPremium?: number | null;
  rfqLink?: string | null;
  note?: string | null;
  assigneeId?: number | null;
}

/** A file uploaded on the RFQ, with the question it answers (null when that question is not in the snapshot). */
export interface RfqVersionFile {
  id: number;
  name: string;
  size: number | null;
  questionId: string;
  question: string | null;
}

export interface PlacementCaseDetail extends PlacementCase {
  rmDetails: {
    note?: string | null;
    expectedPremium?: number | null;
    targetPremium?: number | null;
    insurers?: { id: number; name: string }[];
  };
  rfqVersions: { versionNo: number; rfqVersion: number; receivedAt: string; snapshot: RfqSnapshot; files: RfqVersionFile[] }[];
  events: {
    id: number;
    kind: string;
    title: string;
    detail: string | null;
    from: string | null;
    to: string | null;
    by: string | null;
    at: string;
  }[];
  canAssign: boolean;
  people: PlacementPerson[];
  reviewNote: string | null;
  closeReason: string | null;
  rmQueries: {
    id: number;
    question: string;
    askedBy: string | null;
    askedAt: string;
    reply: string | null;
    repliedBy: string | null;
    repliedAt: string | null;
    waiting: boolean;
    files: QueryFile[];
    replyFiles: QueryFile[];
  }[];
  permissions: {
    work: boolean;
    take: boolean;
    review: boolean;
    askRm: boolean;
    validate: boolean;
    close: boolean;
    select: boolean;
    float: boolean;
    addInsurer: boolean;
    threads: boolean;
    decide?: boolean;
    qcr?: boolean;
    reviewQcr?: boolean;
    restart?: boolean;
    mandate?: boolean;
  };
  panelLocked: boolean;
  round?: number;
}

export type QuoteDecision = 'USABLE' | 'CLARIFICATION' | 'EXCLUDED' | 'SUPERSEDED';

/** A quote file an insurer sent, and the executive's decision on it. */
export interface PlacementQuoteDoc {
  id: number;
  threadId: number;
  threadRef: string;
  insurerId: number;
  label: string;
  version: number;
  rfqVersionNo: number | null;
  current: boolean;
  fileName: string;
  documentId: number | null;
  /** uploaded by the desk, not picked from the insurer's mail */
  uploaded: boolean;
  hasFile: boolean;
  receivedAt: string;
  decision: QuoteDecision | null;
  decisionNote: string | null;
  premium: number | null;
  targetFlag: 'MET' | 'ABOVE' | 'NA';
  decidedBy: string | null;
  decidedAt: string | null;
  openQuestion: boolean;
}

export interface PlacementQcrRow {
  id: number;
  quoteDocId: number;
  insurerId: number;
  insurerName: string;
  threadRef: string | null;
  premium: number | null;
  sumInsured: string | null;
  validUntil: string;
  terms: string | null;
  quoteId: number | null;
}

export interface PlacementQcr {
  id: number;
  version: number;
  rfqVersionNo: number;
  round: number;
  source: 'MANUAL' | 'SINGLE_QUOTE';
  status: 'DRAFT' | 'IN_REVIEW' | 'RELEASED' | 'SUPERSEDED';
  fileName: string | null;
  hasFile: boolean;
  usableInsurers: number;
  earlyReleaseReason: string | null;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
  submittedBy: string | null;
  submittedAt: string | null;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  releasedBy: string | null;
  releasedAt: string | null;
  rows: PlacementQcrRow[];
}

export interface PlacementRevision {
  id: number;
  round: number;
  objectedBy: 'US' | 'CLIENT';
  ask: string;
  askLabel: string;
  reason: string;
  by: string | null;
  at: string;
}

export interface PlacementMandate {
  id: number;
  ref: string;
  status: 'REQUESTED' | 'SIGNED' | 'DECLINED' | 'WITHDRAWN';
  reason: string;
  message: string | null;
  preferredInsurerId: number | null;
  preferredInsurerName: string | null;
  requestedBy: string | null;
  requestedAt: string;
  reminders: number;
  remindedAt: string | null;
  rmAnswer: 'CONSIDERING' | 'SIGNED' | 'DECLINED' | null;
  rmNote: string | null;
  reference: string | null;
  declineReason: string | null;
  answeredBy: string | null;
  answeredAt: string | null;
  withdrawnNote: string | null;
  closedAt: string | null;
}

/** Quotes, QCRs, revisions and mandates of a case (GET /cases/:id/quotes). */
export interface PlacementQuotes {
  rfqVersionNo: number;
  threshold: number;
  usableInsurers: number;
  targetPremium: number | null;
  round: number;
  quotes: PlacementQuoteDoc[];
  missing: { id: number; threadRef: string; fileName: string }[];
  qcrs: PlacementQcr[];
  revisions: PlacementRevision[];
  mandates: PlacementMandate[];
  reasons: { earlyRelease: string[]; mandateRequest: string[]; mandateDecline: string[] };
  insurers: { id: number; name: string }[];
}

export interface QcrRowInput {
  quoteDocId: number;
  premium: number | string;
  sumInsured?: string;
  validUntil: string;
  terms?: string;
}

/** An insurer + branch the RFQ can go to, with why it cannot (lock). */
export interface MarketEntity {
  insurerId: number;
  branchId: number | null;
  insurerName: string;
  branchName: string | null;
  label: string;
  contacts: { contactId: number; name: string | null; email: string }[];
  ccEmails: string[];
  appetite: 'YES' | 'NO' | 'LIMITED' | null;
  lock: string | null;
  selected: boolean;
  /** ticked by the system at insurer selection because the insurer is in appetite for the product */
  autoSelected?: boolean;
  threaded: boolean;
}

export type ThreadStatus =
  | 'RFQ_SENT'
  | 'ACKNOWLEDGED'
  | 'INSURER_CLARIFICATION'
  | 'AWAITING_RM'
  | 'QUOTE_RECEIVED'
  | 'QUOTE_USABLE'
  | 'QUOTE_CLARIFICATION'
  | 'QUOTE_EXCLUDED'
  | 'DECLINED';

export interface MarketThread {
  id: number;
  ref: string;
  rfqVersionNo: number;
  insurerId: number;
  branchId: number | null;
  label: string;
  contacts: { contactId: number; name: string | null; email: string }[];
  ccEmails: string[];
  status: ThreadStatus;
  statusLabel: string;
  floatedAt: string;
  addedAfterFloat: boolean;
  targetMins: number | null;
  remainingMins: number | null;
  held: boolean;
  heldMins: number;
  pauseReason: string | null;
  followUpsSent: number;
  followUpsActive: boolean;
  declineReason: string | null;
  lastEventAt: string;
  pendingReview: number;
  question: {
    id: number;
    question: string;
    askedAt: string;
    rmAskedAt: string | null;
    rmAnswer: string | null;
    rmAnsweredAt: string | null;
    replyText: string | null;
    repliedAt: string | null;
    open: boolean;
    /** files sent to the RM with the question, and the RM's files with the answer */
    rmFiles: QueryFile[];
    rmReplyFiles: QueryFile[];
  } | null;
  quotes: {
    id: number;
    version: number;
    fileName: string;
    contentType: string | null;
    size: number | null;
    receivedAt: string;
    decision: string | null;
    documentId: number | null;
    /** uploaded by the desk, not picked from the insurer's mail */
    uploaded: boolean;
    hasFile: boolean;
  }[];
  events: { id: number; kind: string; text: string; by: string | null; at: string }[];
}

export interface TrailMail {
  id: number;
  threadRef: string | null;
  direction: 'IN' | 'OUT';
  kind: string;
  templateKey: string | null;
  from: string;
  to: string[];
  cc: string[];
  subject: string;
  body: string;
  attachments: { fileName: string; size: number | null; documentId: number | null }[];
  status: 'QUEUED' | 'SENT' | 'FAILED' | 'SKIPPED' | 'RECEIVED';
  error: string | null;
  sentBy: string | null;
  sentByStaff: boolean;
  at: string;
  review: { status: string; classification: string | null; applied: string | null } | null;
}

export interface Mailbox {
  email: string;
  state: 'CONNECTED' | 'NO_SEND' | 'NOT_CONNECTED' | 'NOT_CONFIGURED' | 'UNKNOWN';
  configured: boolean;
  error: string | null;
  pendingReviews?: number;
  qcrReviews?: number;
}

export interface PlacementMarket {
  rfqVersionNo: number;
  productGroup: string | null;
  panelLocked: boolean;
  followUpsStopped: boolean;
  entities: MarketEntity[];
  threads: MarketThread[];
  mailbox: Mailbox | null;
  trail: TrailMail[];
  /** what the RM has answered (RFQ review and insurer threads), for the RFQ mail dialogs to pick from */
  rmContext?: RmContextItem[];
}

/** AI help on the case mailbox (bimasetu-api PlacementAiService): suggestions only, nothing is changed by them. */
export type MailIntent = 'rfq' | 'acknowledgement' | 'query' | 'quote' | 'revised_quote' | 'decline' | 'follow_up' | 'reply' | 'other';

export interface PlacementAiInsights {
  summary: string;
  nextActions: { text: string; threadRef: string | null; priority: 'high' | 'normal' }[];
  threads: {
    ref: string;
    status: string;
    needsReply: boolean;
    pendingAsks: string[];
    keyFacts: { label: string; value: string; mailId: number | null }[];
  }[];
  /** by mail id */
  mails: Record<string, { gist: string; intent: MailIntent }>;
}

export interface PlacementAi {
  /** false: no AI key on this server */
  enabled: boolean;
  model: string | null;
  generatedAt: string | null;
  insights: PlacementAiInsights | null;
  /** the case has no threads or mail yet */
  empty?: boolean;
  /** the mail changed since this reading and it could not be read again */
  stale?: boolean;
  error?: string;
}

export interface PlacementAiDraft {
  text: string;
  notes: string;
  threadId: number;
  ref: string;
  model: string;
}

export interface RmContextItem {
  id: number;
  question: string;
  reply: string;
  repliedAt: string;
  repliedBy: string | null;
  /** set when an insurer's question on that thread asked for it */
  threadRef: string | null;
  insurerName: string | null;
  files: { id: number; name: string; mimeType: string; size: number }[];
}

/** The RM's answers and files ticked to go with an RFQ mail. */
export interface RmInclude {
  queryIds: number[];
  fileIds: number[];
}

export interface ReviewItem {
  id: number;
  mailId: number;
  from: string;
  subject: string;
  body: string;
  attachments: { fileName: string; size: number | null; documentId: number | null }[];
  at: string;
  caseId: number | null;
  caseCode: string | null;
  accountName: string | null;
  threadId: number | null;
  threadRef: string | null;
  classification: string | null;
  classificationLabel: string | null;
  confidence: number | null;
  basis: string | null;
  reason: string | null;
  candidateRefs: string[];
  threads: { id: number; ref: string; label: string; status: ThreadStatus }[];
  /** the email parser: model, or rules when the model is off */
  method?: 'model' | 'rule' | null;
  gist?: string | null;
  /** wrong, junk, corrupted or unsure files (for placement only: the insurer is never told) */
  flags?: string[];
  documents?: { index: number; fileName: string; docType: string; docLabel: string | null; confidence: number | null; flag: string | null }[];
}

export interface PlacementReviews {
  classes: { code: string; label: string }[];
  items: ReviewItem[];
}

/** The line's Placement tab. */
export interface LinePlacementCase {
  id: number;
  code: string;
  stage: PlacementStage;
  stageLabel: string;
  statusLabel: string;
  waitingOn: string | null;
  assigneeName: string | null;
  rfqVersion: number;
  openedAt: string;
  closedAt: string | null;
  outcomeLabel: string | null;
  outcome?: string | null;
  /** why the desk (or the opportunity) closed it */
  closeReason?: string | null;
  manual?: boolean;
  /** the desk closed it while the opportunity is open: sending the RFQ again reopens it */
  canResend?: boolean;
  /** Phase 4: what the line's people see of placement's quotes. */
  round?: number;
  qcrs?: LinePlacementQcr[];
  revisions?: PlacementRevision[];
  mandates?: PlacementMandate[];
  canRevise?: boolean;
  asks?: { code: string; label: string }[];
  declineReasons?: string[];
}

/** A QCR placement released to the line. */
export interface LinePlacementQcr {
  id: number;
  version: number;
  round: number;
  status: 'RELEASED' | 'SUPERSEDED';
  source: 'MANUAL' | 'SINGLE_QUOTE';
  fileName: string | null;
  earlyReleaseReason: string | null;
  note: string | null;
  releasedBy: string | null;
  releasedAt: string;
  rows: { insurerName: string; premium: number; sumInsured: string | null; validUntil: string; terms: string | null; quoteId: number | null }[];
}

export interface InsurerRow {
  id: number;
  name: string;
  active: boolean;
  placementStatus: 'ACTIVE' | 'INACTIVE' | 'DO_NOT_FLOAT';
  brokingCode: string | null;
  note: string | null;
  branches: number;
  contacts: number;
  products: number;
}

export interface InsurerContact {
  id: number;
  branchId: number | null;
  productGroup: string | null;
  name: string | null;
  email: string;
  phone: string | null;
  designation: string | null;
  cc: boolean;
  active: boolean;
}

export interface InsurerDetail extends Omit<InsurerRow, 'branches' | 'contacts' | 'products'> {
  branches: { id: number; name: string; city: string | null; active: boolean }[];
  contacts: InsurerContact[];
  appetite: { productId: number; product: string; group: string | null; appetite: 'YES' | 'NO' | 'LIMITED' | null }[];
  log: { action: string; before: unknown; after: unknown; at: string; by: string | null }[];
}

export interface PlacementProducts {
  timingLobs: string[];
  people: PlacementPerson[];
  products: {
    id: number;
    name: string;
    category: string;
    productGroup: string | null;
    timingLob: string | null;
    placementGroup: string | null;
    executiveId: number | null;
    executive: string | null;
  }[];
}

export interface PlacementSla {
  definitions: {
    id: string;
    touchpoint: string;
    owner: string;
    targetMins: number;
    ownerType: 'INTERNAL' | 'EXTERNAL';
    targetText: string | null;
  }[];
  quoteTargets: { timingLob: string; scenario: 'PREFERRED' | 'NON_PREFERRED' | 'RENEWAL'; businessDays: number }[];
  settings: { key: string; value: string; unit: string | null; description: string | null }[];
}

export interface PlacementTemplate {
  key: string;
  name: string;
  subject: string;
  body: string;
  updatedBy: string | null;
  updatedAt: string;
  placeholders?: string[];
}

/** The Placement desk: cases and the Placement masters. */
const placementService = {
  cases: (params: { scope?: string; stage?: string; q?: string; closed?: string; escalated?: string }) =>
    getRestClient<PlacementWorkbench>(`${base()}/cases`, { params }),
  getCase: (id: number) => getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}`),
  /** open Non-DUA opportunities with no case, by client name or code or opportunity ID; people: owners the Head can pick */
  ticketOpportunities: (q: string) =>
    getRestClient<{ opportunities: TicketOpportunity[]; people: PlacementPerson[] }>(`${base()}/opportunities`, { params: { q } }),
  /** a ticket opened by hand: the RFQ Excel goes as "file", the rest as JSON in "data" */
  createTicket: (data: ManualTicketInput, file?: File | null) => {
    const body = new FormData();
    body.append('data', JSON.stringify(data));
    if (file) body.append('file', file);
    return getRestClient<PlacementCaseDetail>(`${base()}/cases`, { method: 'POST', body });
  },
  /** a manual ticket's RFQ Excel (download with downloadAuthenticatedFile) */
  rfqUploadUrl: (id: number, uploadId: number) => `${base()}/cases/${id}/rfq-uploads/${uploadId}`,
  assign: (id: number, assigneeId: number, version: number) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/assign`, { method: 'POST', body: { assigneeId, version } }),
  take: (id: number, version: number) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/take`, { method: 'POST', body: { version } }),
  review: (id: number, body: { riskTier?: string | null; urgency?: string | null; note?: string | null; version: number }) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/review`, { method: 'PUT', body }),
  askRm: (id: number, questions: string[], version: number, files: File[] = []) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/ask-rm`, { method: 'POST', body: withFiles({ questions, version }, files) }),
  validate: (id: number, version: number) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/validate`, { method: 'POST', body: { version } }),
  close: (id: number, outcome: string, reason: string, version: number) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/close`, { method: 'POST', body: { outcome, reason, version } }),

  // phase 3: the market and insurer mail
  market: (id: number) => getRestClient<PlacementMarket>(`${base()}/cases/${id}/market`),
  select: (id: number, body: { insurerId: number; branchId: number | null; selected: boolean; version: number }) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/panel`, { method: 'PUT', body }),
  float: (id: number, note: string | undefined, version: number, include?: RmInclude) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/float`, { method: 'POST', body: { note, version, include } }),
  addInsurer: (id: number, body: { insurerId: number; branchId: number | null; note?: string; version: number; include?: RmInclude }) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/insurers`, { method: 'POST', body }),
  followUp: (id: number, threadId: number, version: number) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/threads/${threadId}/follow-up`, { method: 'POST', body: { version } }),
  threadAskRm: (id: number, threadId: number, question: string, version: number, files: File[] = []) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/threads/${threadId}/ask-rm`, {
      method: 'POST',
      body: withFiles({ question, version }, files),
    }),
  /** a file attached to one of the case's questions to the RM */
  queryFileUrl: (id: number, fileId: number) => `${base()}/cases/${id}/query-files/${fileId}`,
  threadReply: (id: number, threadId: number, text: string, version: number) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/threads/${threadId}/reply`, { method: 'POST', body: { text, version } }),
  quotes: (id: number) => getRestClient<PlacementQuotes>(`${base()}/cases/${id}/quotes`),
  decideQuote: (id: number, docId: number, body: { decision: string; note?: string; premium?: number | string | null; version: number }) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/quotes/${docId}/decision`, { method: 'POST', body }),
  saveQcr: (id: number, data: { rows: QcrRowInput[]; earlyReleaseReason?: string; note?: string; version: number }, file?: File | null) => {
    const body = new FormData();
    body.append('data', JSON.stringify(data));
    if (file) body.append('file', file);
    return getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/qcrs`, { method: 'POST', body });
  },
  discardQcr: (id: number, qcrId: number, version: number) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/qcrs/${qcrId}/discard`, { method: 'POST', body: { version } }),
  releaseQcr: (id: number, qcrId: number, version: number) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/qcrs/${qcrId}/release`, { method: 'POST', body: { version } }),
  reviewQcr: (id: number, qcrId: number, approve: boolean, note: string | undefined, version: number) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/qcrs/${qcrId}/review`, { method: 'POST', body: { approve, note, version } }),
  /** One RFQ version of the case as a PDF (download with downloadAuthenticatedFile). */
  rfqFileUrl: (id: number, fileId: number) => `${base()}/cases/${id}/rfq-files/${fileId}`,
  rfqPdfUrl: (id: number, versionNo: number) => `${base()}/cases/${id}/rfq-versions/${versionNo}/pdf`,
  /** a quote the desk uploads on an insurer's thread when the email parser missed it */
  uploadQuote: (id: number, threadId: number, file: File, data: { note?: string; version: number }) => {
    const body = new FormData();
    body.append('data', JSON.stringify(data));
    body.append('file', file);
    return getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/threads/${threadId}/quotes`, { method: 'POST', body });
  },
  /** a link to a quote file, parsed from mail or uploaded */
  quoteFile: (id: number, docId: number) => getRestClient<{ url: string; fileName?: string }>(`${base()}/cases/${id}/quotes/${docId}/file`),
  qcrFile: (id: number, qcrId: number) => getRestClient<{ url: string; fileName?: string }>(`${base()}/cases/${id}/qcrs/${qcrId}/file`),
  restart: (id: number, threadIds: number[], text: string, version: number) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/restart`, { method: 'POST', body: { threadIds, text, version } }),
  requestMandate: (id: number, body: { reason: string; preferredInsurerId?: number | null; message?: string; version: number }) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/mandates`, { method: 'POST', body }),
  remindMandate: (id: number, mandateId: number, version: number) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/mandates/${mandateId}/remind`, { method: 'POST', body: { version } }),
  withdrawMandate: (id: number, mandateId: number, note: string, version: number) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/mandates/${mandateId}/withdraw`, { method: 'POST', body: { note, version } }),
  reviews: (scope?: string) => getRestClient<PlacementReviews>(`${base()}/reviews`, { params: { scope } }),
  confirmReview: (id: number, body: { classification: string; caseCode?: string; threadId?: number; threadRef?: string }) =>
    getRestClient<PlacementReviews>(`${base()}/reviews/${id}/confirm`, { method: 'POST', body }),
  dismissReview: (id: number, reason: string) =>
    getRestClient<PlacementReviews>(`${base()}/reviews/${id}/dismiss`, { method: 'POST', body: { reason } }),
  ai: (id: number) => getRestClient<PlacementAi>(`${base()}/cases/${id}/ai`),
  aiRefresh: (id: number) => getRestClient<PlacementAi>(`${base()}/cases/${id}/ai/refresh`, { method: 'POST', body: {} }),
  aiDraft: (id: number, threadId: number, instruction?: string) =>
    getRestClient<PlacementAiDraft>(`${base()}/cases/${id}/threads/${threadId}/ai/draft`, { method: 'POST', body: { instruction } }),
  documentUrl: (documentId: number) => getRestClient<{ url: string }>(`${base()}/documents/${documentId}/url`),
  inbox: () => getRestClient<{ items: PlacementInboxItem[]; total: number }>(`${base()}/inbox`),
  reports: (params: { from?: string; to?: string; assigneeId?: number }) =>
    getRestClient<PlacementReport>(`${base()}/reports`, { params }),
  reportsCsv: (params: { from?: string; to?: string; assigneeId?: number }) =>
    getRestClient<{ fileName: string; body: string }>(`${base()}/reports`, { params: { ...params, format: 'csv' } }),
  mailbox: (refresh?: boolean) => getRestClient<Mailbox>(`${base()}/mailbox`, { params: { refresh: refresh ? '1' : undefined } }),
  /** Connect Gmail: a Google consent link for the signed-in user's own address (Google sends them back to /placement) */
  connectGmail: () => getRestClient<{ url: string; expiresAt: string }>(`${base()}/mailbox/connect`, { method: 'POST', body: {} }),
  /** sends again one of our mails that did not go out (failed, or only recorded), from the presser's Gmail */
  resendMail: (id: number, mailId: number, version: number) =>
    getRestClient<PlacementCaseDetail>(`${base()}/cases/${id}/mails/${mailId}/resend`, { method: 'POST', body: { version } }),

  insurers: () => getRestClient<InsurerRow[]>(`${base()}/masters/insurers`),
  insurer: (id: number) => getRestClient<InsurerDetail>(`${base()}/masters/insurers/${id}`),
  saveInsurer: (id: number, body: Record<string, unknown>) =>
    getRestClient<InsurerDetail>(`${base()}/masters/insurers/${id}`, { method: 'PUT', body }),
  saveBranch: (id: number, body: Record<string, unknown>) =>
    getRestClient<InsurerDetail>(`${base()}/masters/insurers/${id}/branches`, { method: 'POST', body }),
  saveContact: (id: number, body: Record<string, unknown>) =>
    getRestClient<InsurerDetail>(`${base()}/masters/insurers/${id}/contacts`, { method: 'POST', body }),
  saveAppetite: (id: number, appetite: { productId: number; appetite: string | null }[]) =>
    getRestClient<InsurerDetail>(`${base()}/masters/insurers/${id}/appetite`, { method: 'PUT', body: { appetite } }),
  products: () => getRestClient<PlacementProducts>(`${base()}/masters/products`),
  saveProduct: (id: number, body: Record<string, unknown>) =>
    getRestClient<PlacementProducts>(`${base()}/masters/products/${id}`, { method: 'PUT', body }),
  sla: () => getRestClient<PlacementSla>(`${base()}/masters/sla`),
  saveSla: (body: Record<string, unknown>) => getRestClient<PlacementSla>(`${base()}/masters/sla`, { method: 'PUT', body }),
  templates: () => getRestClient<PlacementTemplate[]>(`${base()}/masters/templates`),
  saveTemplate: (key: string, body: Record<string, unknown>) =>
    getRestClient<PlacementTemplate[]>(`${base()}/masters/templates/${encodeURIComponent(key)}`, { method: 'PUT', body }),
};

export default placementService;
