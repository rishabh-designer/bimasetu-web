/**
 * Runtime configuration (same approach as admin-web): public/config.js can set
 * window.__RUNTIME_CONFIG__ after the build; in development the Vite proxy forwards /api.
 */
interface RuntimeConfig {
  VITE_API_BASE_URL?: string;
}

declare global {
  interface Window {
    __RUNTIME_CONFIG__?: RuntimeConfig;
  }
}

export function getEnv(key: keyof RuntimeConfig, defaultValue = ''): string {
  if (window.__RUNTIME_CONFIG__ && window.__RUNTIME_CONFIG__[key]) {
    return window.__RUNTIME_CONFIG__[key] || defaultValue;
  }
  return (import.meta.env[key] as string) || defaultValue;
}

export function getApiBaseUrl(): string {
  return `${getEnv('VITE_API_BASE_URL')}/api/bimasetu`;
}
