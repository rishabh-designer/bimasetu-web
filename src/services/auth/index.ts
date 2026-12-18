import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';
import { User } from '../types';

const base = () => `${getApiBaseUrl()}/auth`;

const login = (email: string, password: string) =>
  getRestClient<{ token: string; user: User }>(`${base()}/login`, {
    method: 'POST',
    body: { email, password },
  });

const me = () => getRestClient<User>(`${base()}/me`);

export default { login, me };
