import getRestClient, { getAuthenticatedBytes } from '../../utils/getRestClient';

/** A file attached to a query, as sent (base64). */
export type QueryFilePayload = { fileName: string; contentType: string; data: string };
import { getApiBaseUrl } from '../../utils/runtime-config';
import { BkPolicy,
  BkL2Form,
  WebsiteQuote,
  BkBuyOnlineKyc,
  BkKycDocument,
  BkAnswer,
  BkL1Form,
  CommandResult,
  LineListItem,
  LineWorkspace,
  PostPaymentDesk,
  VaatunReview,
  VaatunValues,
  Scope,
} from '../types';

const base = () => `${getApiBaseUrl()}/lines`;

const pipeline = (params: {
  scope?: Scope;
  stage?: number;
  status?: string;
  productId?: number;
  q?: string;
  /** By when the opportunity was created; latest first unless "oldest". */
  sort?: 'latest' | 'oldest';
}) => getRestClient<LineListItem[]>(base(), { params });
const get = (id: number, kinds?: string[]) =>
  getRestClient<LineWorkspace>(`${base()}/${id}`, {
    params: { kinds: kinds?.join(',') },
  });

/** Every command is named after the business action; the server decides the stage. */
export interface InsurerBranch {
  vaatunBranchId: number | null;
  label: string;
  identifier: string | null;
  branchCode: string | null;
  address: string | null;
  cityName: string | null;
  stateName: string | null;
}
export interface InsurerBranches {
  insurerId: number;
  insurerName: string;
  /** false: BK-admin has no branches mapped to this insurer */
  mapped: boolean;
  branches: InsurerBranch[];
}

const command = (id: number, action: string, body: Record<string, any> = {}) =>
  getRestClient<CommandResult>(`${base()}/${id}/${action}`, {
    method: 'POST',
    body,
  });

/**
 * A call. At New Lead it is First contact (`disposition`); after that it is Not connected or one of the
 * six outcomes (`outcome`) — the same at every stage.
 */
export interface LogCallPayload {
  mode: 'CLICK_TO_CALL' | 'MANUAL';
  switchResult?: 'CONNECTED' | 'NO_ANSWER' | 'BUSY' | 'UNREACHABLE';
  disposition?: string;
  outcome?:
    | 'NOT_CONNECTED'
    | 'DECIDED'
    | 'CALLBACK'
    | 'CUSTOMER_ACT'
    | 'NEW_POC'
    | 'NOT_INTERESTED'
    | 'DEFERRED';
  taskId?: number;
  callbackAt?: string;
  note?: string;
  lostReason?: string;
  revisitOn?: string;
  poc?: { name: string; mobile: string; email?: string; designation?: string };
  durationSec?: number;
  version?: number;
}

export default {
  pipeline,
  get,
  logCall: (id: number, body: LogCallPayload) => command(id, 'calls', body),
  /** A follow-up with the client on the quotes (Quote Sent) or the RFQ (with the client); the stage doesn't move. */
  followUp: (
    id: number,
    body: {
      about: 'QUOTES' | 'RFQ';
      channel: string;
      response: string;
      note?: string;
      nextAt?: string;
      version?: number;
    },
  ) => command(id, 'follow-up', body),
  saveRequirement: (
    id: number,
    body: {
      answers: Record<string, any>;
      targetPremium?: string | null;
      version?: number;
    },
  ) => command(id, 'requirement', body),
  /** The L1 form as BK's website draws it: BK's questions and the answers in BK's form. */
  l1: (id: number) => getRestClient<BkL1Form>(`${base()}/${id}/l1`),
  /** The picked insurer's L2 questions and the customer's answers, read from BK (like L1). */
  l2: (id: number) => getRestClient<BkL2Form>(`${base()}/${id}/l2`),
  /** Saves the picked insurer's L2 answers to BK, for the picked quote. */
  saveL2: (id: number, body: { answers: Record<string, BkAnswer>; version?: number }) =>
    command(id, 'l2', body),
  /** The policy of a website purchase as BK has it now; link: a short-lived link to the copy. */
  policy: (id: number, link = false) =>
    getRestClient<{ policy: BkPolicy | null }>(`${base()}/${id}/policy`, link ? { params: { link: '1' } } : undefined),
  /** The client's documents for the BK policy (proposal form, mandate letter); links: the signed letter's link. */
  policyDocuments: (id: number, links = false) =>
    getRestClient<{ documents: any }>(`${base()}/${id}/policy/documents`, links ? { params: { links: '1' } } : undefined),
  /** Post-payment desk (HDFC Ergo, Generali): the list, the upload, asking the owner, the RM's check. */
  postPaymentDesk: () => getRestClient<PostPaymentDesk>(`${base()}/post-payment-desk`),
  uploadPolicyCopy: (
    id: number,
    body: {
      fileName: string;
      contentType: string;
      data: string;
      /** optional: Vaatun's AI Entry reads them, and the desk checks them on approval */
      policyNumber?: string;
      startDate?: string;
      endDate?: string;
      version?: number;
    },
  ) => command(id, 'policy-copy', body),
  /** The policy copy as Vaatun's AI Entry read it, and the values to approve for Vaatun's Draft policy. */
  vaatun: (id: number) => getRestClient<VaatunReview>(`${base()}/${id}/vaatun`),
  /** AI Entry reads the copy again (the reviewer's values typed so far are not kept). */
  vaatunReread: (id: number) => command(id, 'vaatun/reread', {}),
  /** A copy from the insurer's API (already with the client): approve the values for Vaatun. */
  vaatunApprove: (id: number, values: VaatunValues) => command(id, 'vaatun/approve', { values }),
  /** A stopped sync: run it again; force when ops checked Vaatun has no Draft from a create that got no answer. */
  vaatunRetry: (id: number, force = false) => command(id, 'vaatun/retry', { force }),
  /** A stopped sync whose policy is not in Vaatun yet: correct the values and run it again. */
  vaatunFix: (id: number, values: VaatunValues) => command(id, 'vaatun/fix', { values }),
  policyCopyLink: (id: number) =>
    getRestClient<{ link: string | null }>(`${base()}/${id}/policy-copy/link`),
  askOwnerPolicyCopy: (id: number, body: { note: string; files?: QueryFilePayload[]; version?: number }) =>
    command(id, 'policy-copy/ask-owner', body),
  /** The owner answers a desk's query (Queries tab); the answer goes back to the desk. */
  /**
   * The owner's answer. body.files: files for the other desks (base64); uploads: files for Placement, sent as multipart
   * ("data" holds the JSON, "files" the files).
   */
  replyQuery: (
    id: number,
    body: { queryId: number; reply: string; files?: QueryFilePayload[]; version?: number },
    uploads: File[] = [],
  ) => {
    if (!uploads.length) return command(id, 'queries/reply', body);
    const form = new FormData();
    form.append('data', JSON.stringify(body));
    uploads.forEach((f) => form.append('files', f));
    return getRestClient<CommandResult>(`${base()}/${id}/queries/reply`, { method: 'POST', body: form });
  },
  /** One of the desks' files on a query: a short-lived link (BK), or the bytes (BimaSetu's own store). */
  queryFile: (id: number, params: { query: string; side: 'question' | 'reply'; index: number }) =>
    getRestClient<{ fileName: string; contentType: string; link: string | null; data?: string }>(
      `${base()}/${id}/queries/file`,
      { params },
    ),
  /** The Post-payment desk approves the reviewed copy: BK, the client's email, Policy Copy Sent, then Vaatun. */
  approvePolicyCopy: (id: number, values: Partial<VaatunValues>, version?: number) =>
    command(id, 'policy-copy/approve', { values, version }),
  /** Sends the client BK's proposal-form email with the fill-and-sign link. */
  sendProposalFormLink: (id: number) => command(id, 'policy/proposal-form-link', {}),
  /** The customer's latest BK quote as the website showed it: every insurer, GST, and the one they went ahead with. */
  websiteQuote: (id: number) => getRestClient<WebsiteQuote>(`${base()}/${id}/website-quote`),
  /** Releases the confirmed insurer before payment: back to Quote Sent (or Details Captured when nothing was shared). */
  changeInsurer: (id: number, body: { reason?: string; version?: number }) =>
    command(id, 'change-insurer', body),
  /** Buy online through BK: every step the website asks, with BK's answers and what each still needs. */
  instantSteps: (id: number) => getRestClient<any>(`${base()}/${id}/instant/steps`),
  /** Saves one buy-online step in BK (holder | workers | marine); answers the steps as BK now has them. */
  saveInstantStep: (id: number, step: 'holder' | 'workers' | 'marine', body: Record<string, any>) =>
    getRestClient<any>(`${base()}/${id}/instant/${step}`, { method: 'POST', body }),
  /** Buy online through BK: the KYC BK holds for the account's company and what the insurer still needs. */
  bkKyc: (id: number) => getRestClient<BkBuyOnlineKyc>(`${base()}/${id}/instant/kyc`),
  /** Saves the company's KYC in BK (only the fields given); answers the KYC as BK now has it. */
  saveBkKyc: (id: number, body: Record<string, any>) =>
    getRestClient<BkBuyOnlineKyc>(`${base()}/${id}/instant/kyc`, { method: 'POST', body }),
  /** Saves a KYC document in BK and reads its number with BK's OCR. */
  uploadBkKycDocument: (
    id: number,
    body: { type: string; fileName: string; contentType: string; data: string },
  ) =>
    getRestClient<BkKycDocument>(`${base()}/${id}/instant/kyc-documents`, { method: 'POST', body }),
  /** #65: what to do with the name / email typed on the website: update the contact, add a contact, or keep. */
  webContact: (
    id: number,
    body: { choice: 'UPDATE' | 'ADD' | 'KEEP'; version?: number },
  ) => command(id, 'web-contact', body),
  /** Saves the L1 answers to BK (completed when every required answer is in). */
  saveL1: (
    id: number,
    body: {
      answers: Record<string, BkAnswer>;
      /** MLOP / FLOP extra form answers, by section then question. */
      extra?: Record<string, Record<string, BkAnswer>>;
      version?: number;
    },
  ) => command(id, 'l1', body),
  recordRaterQuotes: (
    id: number,
    body: {
      quotes: {
        insurerId: number;
        premium?: number;
        declined?: boolean;
        declineReason?: string;
        realtimeIssuance?: boolean;
      }[];
    },
  ) => command(id, 'rater-quotes', body),
  /** QA 18: Re-quote on a Non-DUA opportunity at Details Captured: the insurers' prices by hand → Quotes Received. */
  recordManualQuotes: (
    id: number,
    body: {
      quotes: { insurerId: number; premium?: number; declined?: boolean; declineReason?: string }[];
      version?: number;
    },
  ) => command(id, 'manual-quotes', body),
  /** QA 33: BK's rater prices for the customer's L1 answers, recorded as the line's rater quotes. */
  fetchRaterQuotes: (id: number, body: { version?: number }) =>
    command(id, 'rater-quotes/fetch', body),
  sendQcr: (
    id: number,
    body: { quoteIds: number[]; how: 'SYSTEM' | 'HAND'; channel?: string },
  ) => command(id, 'qcr/send', body),
  shareMoreQuotes: (
    id: number,
    body: { quoteIds: number[]; how: 'SYSTEM' | 'HAND'; channel?: string },
  ) => command(id, 'qcr/share-more', body),
  /** The RM asks placement for more: round N+1 (Quotes Received or Quote Sent, Non-DUA). */
  placementRevision: (
    id: number,
    body: { objectedBy: 'US' | 'CLIENT'; ask: string; reason: string; version?: number },
  ) => command(id, 'placement/revision', body),
  /** The client's answer to placement's exclusive mandate request. */
  placementMandate: (
    id: number,
    body: { answer: 'CONSIDERING' | 'SIGNED' | 'DECLINED'; note?: string; reference?: string; declineReason?: string; version?: number },
  ) => command(id, 'placement/mandate', body),
  /** A file a desk attached to one of the line's queries (opened with the user's token). */
  queryFileUrl: (id: number, fileId: number) => `${base()}/${id}/queries/files/${fileId}`,
  /** A signed link to a released placement QCR's file. */
  placementQcrFile: (id: number, qcrId: number) =>
    getRestClient<{ url: string; fileName: string | null }>(`${base()}/${id}/placement/qcrs/${qcrId}/file`),
  /** QA: Change details and re-quote at Quote Sent (next round, back to Details Captured; edit L1 → BK prices again). */
  requote: (id: number, reason: string, version?: number) =>
    command(id, 'requote', { reason, version }),
  /** The QCR PDF BimaSetu sent (BK's quote comparison report), opened or downloaded with the user's token. */
  qcrPdfUrl: (id: number, qcrId: number, download?: boolean) =>
    `${base()}/${id}/qcrs/${qcrId}/pdf${download ? '?download=1' : ''}`,
  qcrPdfBytes: (id: number, qcrId: number) =>
    getAuthenticatedBytes(`${base()}/${id}/qcrs/${qcrId}/pdf`),
  /** QA: the PDF BK made for a rater quote (opened or downloaded with the user's token). */
  quotePdfUrl: (id: number, quoteId: number, download?: boolean) =>
    `${base()}/${id}/quotes/${quoteId}/pdf${download ? '?download=1' : ''}`,
  /** QA: the insurer's branches as BK-admin maps them (synced from Vaatun). */
  insurerBranches: (id: number, insurerId?: number | null) =>
    getRestClient<InsurerBranches>(
      `${base()}/${id}/insurer-branches${insurerId ? `?insurerId=${insurerId}` : ''}`,
    ),
  rejectAll: (id: number, reason?: string) =>
    command(id, 'quotes/reject-all', { reason }),
  confirm: (
    id: number,
    quoteId: number,
    insurerBranch?: string,
    insurerBranchVaatunId?: number | null,
  ) => command(id, 'confirm', { quoteId, insurerBranch, insurerBranchVaatunId }),
  quickCall: (id: number) => command(id, 'quick-call'),
  /** Payment desk, the owner's side: raise ('') · answer Payment Ops ('reply') · new link ('regenerate') · record the payment ('confirm') */
  paymentRequest: (
    id: number,
    step: '' | 'reply' | 'regenerate' | 'confirm',
    body: Record<string, any> = {},
  ) => command(id, step ? `payment-request/${step}` : 'payment-request', body),
  instant: (
    id: number,
    step: 'details' | 'link' | 'send' | 'simulate-payment' | 'share' | 'switch',
    body: Record<string, any> = {},
  ) => command(id, `instant/${step}`, body),
  changeStatus: (
    id: number,
    body: {
      status: string;
      reason?: string;
      revisitAt?: string;
      tried?: string;
    },
  ) => command(id, 'status', body),
  resume: (id: number) => command(id, 'resume'),
  /** Record payment (insurer portal): payment, policy copy and dates; the policy is created in BK either way; emailClient false keeps the copy from being emailed (QA) */
  recordPortalPayment: (id: number, body: Record<string, any>) => command(id, 'payment/portal', body),
  /** Send the policy copy kept at Payment Completed (Record payment · Send later) */
  sendPolicyCopy: (id: number, values: Partial<VaatunValues>, version?: number) =>
    command(id, 'policy-copy/send', { values, version }),
  recordPayment: (id: number, body: { reference: string; amount?: string }) =>
    command(id, 'payment', body),
  advancePostSales: (id: number, note?: string) =>
    command(id, 'post-sales/next', { note }),
  reassign: (id: number, toUserId: number, reason: string) =>
    command(id, 'reassign', { toUserId, reason }),
  takeOver: (id: number, reason: string) =>
    command(id, 'take-over', { reason }),
  handBack: (id: number, reason: string) =>
    command(id, 'hand-back', { reason }),
};
