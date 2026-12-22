/**
 * Local-dev only: the dev environment's test accounts, one per role, so clicking the login's "Log in"
 * heading can fill the next one in. Outside `vite` dev the list is empty, so a build ships none of it.
 * The shared password comes from VITE_DEV_LOGIN_PASSWORD in .env.development.local (never committed);
 * without it only the email is filled. An account with its own password (Ria's two) reads it from its own
 * variable, VITE_DEV_LOGIN_PASSWORD_RIA, in the same file.
 *
 * Usage: const next = DEV_ACCOUNTS[(i + 1) % DEV_ACCOUNTS.length];
 */
export interface DevAccount {
  name: string;
  role: string;
  email: string;
  /** this account's own password, when it isn't the shared one */
  password?: string;
}

/** Ria's accounts don't use the shared password */
const RIA_PASSWORD: string | undefined = import.meta.env.DEV
  ? import.meta.env.VITE_DEV_LOGIN_PASSWORD_RIA
  : undefined;

export const DEV_ACCOUNTS: DevAccount[] = import.meta.env.DEV
  ? [
      {
        name: 'Aditya Parsai',
        role: 'Administrator',
        email: 'aditya.parsai@bimakavach.com',
      },
      {
        name: 'Ria Kadam',
        role: 'Pre-sales (ABM) Executive',
        email: 'ria.kadame@bimakavach.com',
        password: RIA_PASSWORD,
      },
      {
        name: 'Ria Kadam',
        role: 'Pre-sales (ABM) Manager',
        email: 'ria.kadamm@bimakavach.com',
        password: RIA_PASSWORD,
      },
      {
        name: 'Dhruvil Morakhiya',
        role: 'Sales Executive',
        email: 'dhruvile@bimakavach.com',
      },
      {
        name: 'Dhruvil Morakhiya',
        role: 'Sales Manager',
        email: 'dhruvilm@bimakavach.com',
      },
      {
        name: 'Shubh Bangar',
        role: 'Post-sales (RM) Executive',
        email: 'shubh@bimakavach.test',
      },
      {
        name: 'Chaitali',
        role: 'Post-sales (RM) Manager',
        email: 'chaitali@bimakavach.test',
      },
      {
        name: 'Gopi Solia',
        role: 'Payment and Post-payment desk Manager',
        email: 'gopi.solia@bimakavach.com',
      },
      {
        name: 'Himani',
        role: 'Placement Manager',
        email: 'himani@bimakavach.com',
      },
    ]
  : [];

export const DEV_PASSWORD: string = import.meta.env.DEV
  ? (import.meta.env.VITE_DEV_LOGIN_PASSWORD ?? '')
  : '';
