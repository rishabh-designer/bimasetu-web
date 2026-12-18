import { useEffect, useState } from 'react';
import renewalService, { RenewalHome } from '../../services/renewals';
import { ApiError } from '../../utils/getRestClient';

/** The renewal numbers, urgent rows and upcoming buckets for Home, for a month (none: the current one).
    Fetched only when `enabled`: roles without renewals never call it. */
export function useRenewalHome(enabled: boolean) {
  const [month, setMonth] = useState<string | undefined>();
  const [data, setData] = useState<RenewalHome | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  useEffect(() => {
    if (!enabled) return;
    renewalService
      .home(month)
      .then(setData)
      .catch((e) => setError(e));
  }, [enabled, month]);
  return { data, error, setMonth };
}
