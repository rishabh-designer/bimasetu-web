import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';

/** The client's payment link (Generali): what to post to the insurer's payment page, or why it no longer opens. */
export type PayLink =
  | {
      status: 'OPEN';
      insurerName: string;
      postUrl: string;
      fields: Record<string, string | number | null>;
    }
  | { status: 'OPEN'; insurerName: string; redirect: string }
  | { status: 'PAID' | 'EXPIRED' | 'REPLACED' | 'CLOSED'; insurerName: string };

const get = (token: string) =>
  getRestClient<PayLink>(
    `${getApiBaseUrl()}/public/pay/${encodeURIComponent(token)}`,
  );

export default { get };
