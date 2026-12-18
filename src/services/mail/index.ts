import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';

const base = () => `${getApiBaseUrl()}/mail`;

/** Which conversation a mail is on: the client, placement's insurers, or BimaSetu's own desks. */
export type MailLeg = 'CUSTOMER' | 'PLACEMENT' | 'INTERNAL';

export type ParseStatus =
  'PARSING' | 'APPLIED' | 'PENDING' | 'DISMISSED' | 'LOGGED';

export interface MailNextStep {
  code: string | null;
  label: string;
  text: string;
  why?: string;
  quoteId?: number | null;
  flags?: string[];
}

/** What the email parser made of a reply. */
export interface MailParse {
  inboundId: number;
  category: string | null;
  categoryLabel: string | null;
  confidence: number | null;
  mappingConfidence: number | null;
  /** model: read by the AI model · rule: by keywords (the model was off or failed) */
  method: 'model' | 'rule' | null;
  gist: string | null;
  reviewStatus: ParseStatus;
  reviewKind: 'UNMAPPED' | 'UNCLEAR' | 'OTHER' | null;
  reason: string | null;
  applied: string[];
  flags: string[];
  nextStep: MailNextStep | null;
  handled: boolean;
}

export interface MailAttachment {
  fileName: string;
  size: number | null;
  documentId: number | null;
  docType: string | null;
  docLabel: string | null;
  confidence: number | null;
  /** wrong, junk, corrupted or unsure: for the user only, the sender is never told */
  flag: string | null;
  savedTo: string | null;
}

export interface LineMail {
  /** L-… BimaSetu's client / internal mail · P-… placement's insurer mail */
  id: string;
  leg: MailLeg;
  direction: 'IN' | 'OUT';
  kind: string | null;
  channel: 'LAYER' | 'BK';
  status: string;
  error: string | null;
  from: string;
  to: string[];
  cc: string[];
  subject: string | null;
  body: string | null;
  at: string;
  sentByStaff: boolean;
  thread: string;
  threadRef?: string | null;
  caseCode?: string | null;
  attachments: MailAttachment[];
  parse: MailParse | null;
}

export type MailboxState =
  'CONNECTED' | 'NOT_CONNECTED' | 'NO_SEND' | 'NOT_CONFIGURED' | 'UNKNOWN';

export interface MailboxInfo {
  email: string;
  state: MailboxState;
  configured: boolean;
  error: string | null;
  pendingReviews?: number;
}

export interface LineMailTrail {
  items: LineMail[];
  counts: Record<MailLeg, number>;
  /** whose Gmail client mail goes from (the owner) */
  sender: { name: string; email: string } | null;
  /** the signed-in user's Gmail, when they own the opportunity */
  mailbox: MailboxInfo | null;
  isOwner: boolean;
}

export interface MailReviewItem {
  id: number;
  mailId: number;
  from: string;
  subject: string | null;
  body: string;
  at: string;
  attachments: MailAttachment[];
  lineId: number | null;
  lineCode: string | null;
  accountName: string | null;
  productName: string | null;
  ownerName: string | null;
  stage: string | null;
  kind: 'UNMAPPED' | 'UNCLEAR' | 'OTHER' | null;
  reason: string | null;
  category: string | null;
  categoryLabel: string | null;
  confidence: number | null;
  mappingConfidence: number | null;
  basis: string | null;
  method: 'model' | 'rule' | null;
  gist: string | null;
  flags: string[];
  result: {
    questions?: string[];
    selectedQuote?: { insurer: string | null; quoteRef: string | null } | null;
  };
  /** OP-…/CU refs it might belong to (the sender writes on several) */
  candidates: string[];
}

export interface MailReviews {
  categories: { code: string; label: string }[];
  items: MailReviewItem[];
}

/** The client mail on an opportunity's next-action card (Line.clientMail). */
export interface ClientMailCard {
  id: number;
  status: ParseStatus;
  kind: string | null;
  reason: string | null;
  category: string | null;
  categoryLabel: string | null;
  confidence: number | null;
  gist: string | null;
  from: string;
  subject: string | null;
  nextStep: MailNextStep | null;
  applied: string[];
  flags: string[];
}

const mailService = {
  trail: (lineId: number) =>
    getRestClient<LineMailTrail>(`${base()}/lines/${lineId}`),
  documentUrl: (lineId: number, documentId: number) =>
    getRestClient<{ url: string }>(
      `${base()}/lines/${lineId}/documents/${documentId}/url`,
    ),
  stepDone: (lineId: number, inboundId: number) =>
    getRestClient<{ done: boolean }>(
      `${base()}/lines/${lineId}/inbound/${inboundId}/handled`,
      { method: 'POST', body: {} },
    ),
  reviews: (scope?: 'mine' | 'unmapped' | 'all') =>
    getRestClient<MailReviews>(`${base()}/reviews`, { params: { scope } }),
  attach: (id: number, lineCode: string) =>
    getRestClient<MailReviews>(`${base()}/reviews/${id}/attach`, {
      method: 'POST',
      body: { lineCode },
    }),
  confirm: (
    id: number,
    body: { category: string; quoteRef?: string; questions?: string[] },
  ) =>
    getRestClient<MailReviews>(`${base()}/reviews/${id}/confirm`, {
      method: 'POST',
      body,
    }),
  dismiss: (id: number, reason: string) =>
    getRestClient<MailReviews>(`${base()}/reviews/${id}/dismiss`, {
      method: 'POST',
      body: { reason },
    }),
  /** The user's own Gmail; namaste (admins): the Namaste mailbox that sends the internal desk mail. */
  mailbox: (namaste?: boolean) =>
    getRestClient<MailboxInfo>(`${base()}/mailbox`, {
      params: { namaste: namaste ? '1' : undefined },
    }),
  /** Google's consent link for the user's own Gmail; Google returns the browser to returnTo (a path of this app). */
  connectGmail: (returnTo: string, namaste?: boolean) =>
    getRestClient<{ url: string; expiresAt: string }>(
      `${base()}/mailbox/connect`,
      { method: 'POST', body: { returnTo, namaste: !!namaste } },
    ),
};

export default mailService;
