import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';
import { PaymentDesk, PaymentRequestView } from '../types';
import type { QueryFilePayload } from '../lines';

const base = () => `${getApiBaseUrl()}/payment-desk`;

/** The Payment desk (Administrator, for now): payment requests waiting on Payment Ops. */
const paymentDeskService = {
  list: () => getRestClient<PaymentDesk>(base()),
  get: (id: number) => getRestClient<PaymentRequestView>(`${base()}/${id}`),
  ask: (id: number, question: string, files: QueryFilePayload[] = []) =>
    getRestClient<PaymentRequestView>(`${base()}/${id}/ask`, { method: 'POST', body: { question, files } }),
  send: (id: number, body: Record<string, any>) =>
    getRestClient<PaymentRequestView>(`${base()}/${id}/send`, { method: 'POST', body }),
  fileLink: (id: number, which: 'proforma' | 'proof') =>
    getRestClient<{ link: string | null; local?: boolean }>(`${base()}/${id}/file-link`, { params: { which } }),
};

export default paymentDeskService;
