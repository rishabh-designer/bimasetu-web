import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';
import { Bootstrap, Question } from '../types';

const base = () => `${getApiBaseUrl()}/masters`;

export interface Calendar {
  workStart: string;
  workEnd: string;
  workDays: number[];
  timezone: string;
  hourlyMinute: number;
  dailyTime: string;
  holidays: { date: string; name: string }[];
}

export interface Setting {
  settingKey: string;
  value: string;
  unit: string;
  description: string;
  /** The smallest value the API accepts. */
  min?: number;
  /** Products with their own value; every other product follows the default. */
  perProduct: { productId: number; productName: string; value: number }[];
}

const bootstrap = () => getRestClient<Bootstrap>(`${base()}/bootstrap`);
const questions = (template: string) =>
  getRestClient<Question[]>(`${base()}/questions/${template}`);
const calendar = () => getRestClient<Calendar>(`${base()}/calendar`);
/** The fire form's pincodes for a district (BK's pincode master). */
const pincodes = (district: string) =>
  getRestClient<{ id?: number | null; pincode: string; city: string | null }[]>(
    `${base()}/pincodes`,
    { params: { district } },
  );
/** A BK product's limit-of-liability ranges, for the project value block's third-party limit. */
const limits = (productId: number) =>
  getRestClient<{ id: number; label: string }[]>(`${base()}/limits`, {
    params: { productId },
  });
/** Marine pincodes starting with these digits (4 or more), from BK. */
const areaCodes = (prefix: string) =>
  getRestClient<{ pincode: string; area: string | null }[]>(
    `${base()}/area-codes`,
    { params: { prefix } },
  );
/** One pincode's areas with BK's area codes (an insurer's proposal asks for the area code). */
const areasOfPincode = (pincode: string) =>
  getRestClient<{ pincode: string; area: string | null; areaCode: string }[]>(
    `${base()}/area-codes`,
    { params: { pincode } },
  );
/** BK's risk-location lists as the website shows them: states, a state's cities, a city's pincodes. */
const bkLocations = (params: { stateCode?: number | string; cityCode?: number | string } = {}) =>
  getRestClient<{ code: number | string; name: string }[]>(`${base()}/bk-locations`, { params });
/** Marine ports: a voyage's port countries, or a country's port cities. */
const marinePorts = (params: { voyage?: string; country?: string }) =>
  getRestClient<{ fromCountries?: string[]; toCountries?: string[]; cities?: string[] }>(`${base()}/marine-ports`, { params });
/** The fire form's districts, with BK's ids (from BK's pincode master). */
const districts = () =>
  getRestClient<{ id: number | null; name: string; state: string | null }[]>(
    `${base()}/districts`,
  );
const updateCalendar = (body: Calendar) =>
  getRestClient<Calendar>(`${base()}/calendar`, { method: 'PUT', body });
const settings = () => getRestClient<Setting[]>(`${base()}/settings`);
const updateSettings = (values: Record<string, number>) =>
  getRestClient<Setting[]>(`${base()}/settings`, {
    method: 'PUT',
    body: { values },
  });

const updateProductSettings = (
  productId: number,
  values: Record<string, number | null>,
) =>
  getRestClient<Setting[]>(`${base()}/settings/products/${productId}`, {
    method: 'PUT',
    body: { values },
  });

/** Vaatun's company industries: an account's industry is one of these (Vaatun gets it with the account). */
let industriesCache: Promise<{ id: number; name: string }[]> | null = null;
const vaatunIndustries = () => {
  if (!industriesCache) {
    industriesCache = getRestClient<{ industries: { id: number; name: string }[] }>(`${base()}/vaatun/industries`)
      .then((r) => r.industries || [])
      .catch((e) => {
        industriesCache = null;
        throw e;
      });
  }
  return industriesCache;
};

/** Vaatun's product types (the product a Draft policy is created as). */
const vaatunProductTypes = () =>
  getRestClient<{ productTypes: { id: number; name: string; category: string | null; active: boolean }[] }>(
    `${base()}/vaatun/product-types`,
  ).then((r) => r.productTypes || []);

/**
 * Masters → Vaatun: whether policies are sent to Vaatun (as BK's send-policy-to-vaatun; off until turned on), and the
 * Vaatun partner ids for System and Milind Vitvekar (Booked By / Booked Under / Business Credit).
 */
export interface VaatunCrediting {
  sendPolicies: boolean;
  systemPartnerId: number | null;
  gatewayPartnerId: number | null;
}
const vaatunCrediting = () => getRestClient<VaatunCrediting>(`${base()}/vaatun/crediting`);
const saveVaatunCrediting = (body: Partial<VaatunCrediting>) =>
  getRestClient<VaatunCrediting>(`${base()}/vaatun/crediting`, { method: 'PUT', body });

export default {
  vaatunCrediting,
  saveVaatunCrediting,
  vaatunIndustries,
  vaatunProductTypes,
  pincodes,
  districts,
  areaCodes,
  areasOfPincode,
  bkLocations,
  marinePorts,
  limits,
  updateProductSettings,
  bootstrap,
  questions,
  calendar,
  updateCalendar,
  settings,
  updateSettings,
};
