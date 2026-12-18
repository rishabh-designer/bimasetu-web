import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';

export type AnswerType =
  | 'text'
  | 'number'
  | 'currency'
  | 'percent'
  | 'date'
  | 'year'
  | 'yesno'
  | 'radio'
  | 'dropdown'
  | 'checks'
  | 'file'
  | 'address'
  | 'table';
export type TextFormat = '' | 'mobile' | 'pan' | 'gst' | 'email';
export type PrefillRule = 'once' | 'shared' | 'fresh';
export type ColumnType = 'text' | 'number' | 'currency' | 'year' | 'date';
export type RfqStatus = 'DRAFT' | 'APPROVED' | 'AWAITING_REAPPROVAL' | 'SENT';
export type Journey = 'new' | 'cross_sell' | 'renewal';

/** Show-when: parents are OR-ed; equals "any" = any option ticked (Checkbox). */
export interface ShowWhen {
  parents: string[];
  equals: string;
  always_for: number[];
}

export interface RfqQuestion {
  questionId: string;
  version: number;
  status?: 'ACTIVE' | 'RETIRED';
  section: 'generic' | 'product';
  group: string;
  label: string;
  help: string;
  answerType: AnswerType;
  format: TextFormat;
  options: string[];
  tableColumns: { name: string; type: ColumnType }[];
  tableRows: string[];
  required: boolean;
  prefillRule: PrefillRule;
  showWhen: ShowWhen | null;
  optionsTbd?: boolean;
  sortOrder?: number;
  products: number[];
  /** Where the answer may already be known on the opportunity, in order (first with a value wins). */
  prefillSources?: string[];
  updatedAt?: string;
}

export interface RfqProduct {
  id: number;
  name: string;
  shortName: string;
  status?: string;
  /** The BK product master entry this RFQ product takes its name from. */
  bkProductId?: number | null;
  syncedAt?: string | null;
  /** The form this one started as a copy of. */
  copiedFrom?: number | null;
}

/** One of BimaSetu's products (what opportunities are on). Copied from BK, so bkProductId = id; it opens that product's RFQ form. */
export interface BimasetuProduct {
  id: number;
  name: string;
  category: string;
  active: boolean;
  bkProductId: number | null;
  rfqProductId: number | null;
}

/** A product from the BK product master (microservice-common, via the gateway). */
export interface BkProduct {
  bkProductId: number;
  name: string;
  shortName: string | null;
  usageType: string | null;
  group: string | null;
  parentId: number | null;
  parentName: string | null;
  rfqProductId: number | null;
}

export interface SyncResult {
  linked: number;
  unlinked: number;
  renamed: { id: number; from: string; to: string }[];
  missing: { id: number; name: string; bkProductId: number }[];
  failed: { id: number; name: string; reason: string }[];
}

export type Answers = Record<string, any>;
export interface FileAnswer {
  id: number;
  name: string;
  size: number;
}

export interface LastSaved {
  by: 'CUSTOMER' | 'RM';
  name: string;
  at: string;
}

export interface RfqSummary {
  id: number;
  code: string;
  status: RfqStatus;
  statusLabel: string;
  journey: Journey;
  journeyLabel: string;
  product: RfqProduct;
  account: { id?: number; name: string; code?: string };
  lineId?: number | null;
  lineCode?: string | null;
  currentVersion: number | null;
  createdAt: string;
  approvedAt: string | null;
  sentAt: string | null;
  lastSaved: LastSaved | null;
}

export interface RfqVersionView {
  version: number;
  approvedAt: string;
  genericVersion?: number | null;
  product: { id: number; name: string };
  questions: RfqQuestion[];
  answers: Answers;
}

/** What the RM adds when sending to Bima Placement (all optional). */
export interface PlacementInput {
  note?: string;
  expectedPremium?: number;
  targetPremium?: number;
  insurerIds?: number[];
}

export interface PlacementDetails {
  note: string | null;
  expectedPremium: number | null;
  targetPremium: number | null;
  insurers: { id: number; name: string }[];
}

export interface RfqDetail extends RfqSummary {
  questions: RfqQuestion[];
  answers: Answers;
  prefill: Answers;
  versions: { version: number; approvedAt: string; rfqId: number }[];
  permissions: {
    canEdit: boolean;
    canApprove: boolean;
    canSend: boolean;
    canReopen: boolean;
  };
  link?: string;
  emailTo?: string | null;
  emailSentAt?: string | null;
  createdByName?: string | null;
  sentByName?: string | null;
  placement?: PlacementDetails | null;
  /** The customer view after approval: what they approved. */
  approved?: RfqVersionView;
  email?: { sent: boolean; reason?: string };
}

export interface SaveResult {
  status: RfqStatus;
  statusLabel: string;
  lastSaved: LastSaved;
}

export interface ConfigOverview {
  products: RfqProduct[];
  bimasetuProducts: BimasetuProduct[];
  questions: RfqQuestion[];
  groups: string[];
  answerTypes: { code: AnswerType; label: string }[];
  nextQuestionId: string;
  /** What "prefill from opportunity" can draw on: account, contact, website lead, requirement / L1 answers. */
  prefillSources: { code: string; label: string; group: string }[];
}

export interface ChangeLogEntry {
  id: number;
  entity: string;
  questionId: string | null;
  productId: number | null;
  action: string;
  change: string;
  version: number | null;
  actorName: string;
  at: string;
}

export type QuestionDraft = Omit<RfqQuestion, 'questionId' | 'version'> & {
  questionId?: string;
  version?: number;
};

const api = () => getApiBaseUrl();

// ---------------------------------------------------------------- configurator (Admin)
const overview = () => getRestClient<ConfigOverview>(`${api()}/rfq-config`);
const changeLog = () =>
  getRestClient<ChangeLogEntry[]>(`${api()}/rfq-config/log`);
const createQuestion = (body: QuestionDraft) =>
  getRestClient<{ question: RfqQuestion; overview: ConfigOverview }>(
    `${api()}/rfq-config/questions`,
    { method: 'POST', body },
  );
const updateQuestion = (questionId: string, body: QuestionDraft) =>
  getRestClient<{ question: RfqQuestion; overview: ConfigOverview }>(
    `${api()}/rfq-config/questions/${questionId}`,
    { method: 'PUT', body },
  );
const setStatus = (questionId: string, retire: boolean) =>
  getRestClient<{ question: RfqQuestion; overview: ConfigOverview }>(
    `${api()}/rfq-config/questions/${questionId}/${retire ? 'retire' : 'restore'}`,
    { method: 'POST', body: {} },
  );
const move = (questionId: string, dir: -1 | 1) =>
  getRestClient<{ question: RfqQuestion; overview: ConfigOverview }>(
    `${api()}/rfq-config/questions/${questionId}/move`,
    { method: 'POST', body: { dir } },
  );
const setMapping = (questionId: string, productId: number, on: boolean) =>
  getRestClient<{ question: RfqQuestion; overview: ConfigOverview }>(
    `${api()}/rfq-config/matrix`,
    { method: 'PUT', body: { questionId, productId, on } },
  );
const addProduct = (body: {
  bkProductId?: number;
  name?: string;
  copyFrom?: number;
}) =>
  getRestClient<{ productId: number; overview: ConfigOverview }>(
    `${api()}/rfq-config/products`,
    { method: 'POST', body },
  );
const bkProducts = () =>
  getRestClient<{ connected: boolean; products: BkProduct[] }>(
    `${api()}/rfq-config/bk-products`,
  );
const linkProduct = (productId: number, bkProductId: number | null) =>
  getRestClient<{ overview: ConfigOverview }>(
    `${api()}/rfq-config/products/${productId}/bk-link`,
    { method: 'PUT', body: { bkProductId } },
  );
const setProductStatus = (productId: number, retire: boolean) =>
  getRestClient<{ overview: ConfigOverview }>(
    `${api()}/rfq-config/products/${productId}/status`,
    { method: 'PUT', body: { status: retire ? 'RETIRED' : 'ACTIVE' } },
  );
const syncProducts = () =>
  getRestClient<SyncResult & { overview: ConfigOverview }>(
    `${api()}/rfq-config/products/sync`,
    { method: 'POST', body: {} },
  );

// ---------------------------------------------------------------- RM
const list = (params: { lineId?: number; accountId?: number }) =>
  getRestClient<{
    rfqs: RfqSummary[];
    /** The opportunity's own RFQ form (lineId only), or why it has none. */
    form?: { id: number; name: string } | null;
    formProblem?: string | null;
  }>(`${api()}/rfqs`, { params });
const create = (lineId: number) =>
  getRestClient<RfqDetail>(`${api()}/rfqs`, {
    method: 'POST',
    body: { lineId },
  });
const get = (id: number) => getRestClient<RfqDetail>(`${api()}/rfqs/${id}`);
const saveDraft = (id: number, answers: Answers) =>
  getRestClient<SaveResult>(`${api()}/rfqs/${id}/draft`, {
    method: 'PUT',
    body: { answers },
  });
const reopen = (id: number) =>
  getRestClient<RfqDetail>(`${api()}/rfqs/${id}/reopen`, {
    method: 'POST',
    body: {},
  });
const send = (id: number, body: PlacementInput = {}) =>
  getRestClient<RfqDetail>(`${api()}/rfqs/${id}/send`, {
    method: 'POST',
    body,
  });
const resendEmail = (id: number) =>
  getRestClient<RfqDetail>(`${api()}/rfqs/${id}/email`, {
    method: 'POST',
    body: {},
  });
const version = (id: number, v: number) =>
  getRestClient<RfqVersionView>(`${api()}/rfqs/${id}/versions/${v}`);
const upload = (id: number, questionId: string, file: File) => {
  const body = new FormData();
  body.append('questionId', questionId);
  body.append('file', file);
  return getRestClient<FileAnswer>(`${api()}/rfqs/${id}/files`, {
    method: 'POST',
    body,
  });
};
const fileUrl = (id: number, fileId: number) =>
  `${api()}/rfqs/${id}/files/${fileId}`;
/** The RFQ as a PDF: an approved version, or (no version) the answers as they stand. */
const pdfUrl = (id: number, version?: number | null) =>
  `${api()}/rfqs/${id}/pdf${version ? `?version=${version}` : ''}`;

// ---------------------------------------------------------------- customer link (no login)
const pub = (token: string) =>
  `${api()}/public/rfq/${encodeURIComponent(token)}`;
const publicGet = (token: string) => getRestClient<RfqDetail>(pub(token));
const publicSave = (token: string, answers: Answers) =>
  getRestClient<SaveResult>(`${pub(token)}/draft`, {
    method: 'PUT',
    body: { answers },
  });
const publicApprove = (token: string, answers: Answers) =>
  getRestClient<RfqDetail>(`${pub(token)}/approve`, {
    method: 'POST',
    body: { answers },
  });
const publicUpload = (token: string, questionId: string, file: File) => {
  const body = new FormData();
  body.append('questionId', questionId);
  body.append('file', file);
  return getRestClient<FileAnswer>(`${pub(token)}/files`, {
    method: 'POST',
    body,
  });
};
const publicFileUrl = (token: string, fileId: number) =>
  `${pub(token)}/files/${fileId}`;

export default {
  overview,
  changeLog,
  createQuestion,
  updateQuestion,
  setStatus,
  move,
  setMapping,
  addProduct,
  bkProducts,
  linkProduct,
  setProductStatus,
  syncProducts,
  list,
  create,
  get,
  saveDraft,
  reopen,
  send,
  resendEmail,
  version,
  upload,
  fileUrl,
  pdfUrl,
  publicGet,
  publicSave,
  publicApprove,
  publicUpload,
  publicFileUrl,
};
