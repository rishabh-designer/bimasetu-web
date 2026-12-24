import queryString from 'query-string';

type FetchOptions = {
  method?: string;
  headers?: Record<string, string>;
  body?: any;
  params?: Record<string, any>;
};

/** The error shape every BimaSetu API failure returns. */
export interface ApiError {
  status: number;
  message: string;
  code?: string | null;
  details?: { field: string; message: string }[];
  /** PRODUCT_ALREADY_OPEN: the open opportunity for the same product on the account. */
  existing?: { lineId: number; code: string; ownerName: string | null };
}

function handleSessionExpired() {
  localStorage.removeItem('token');
  if (window.location.pathname !== '/login') {
    window.location.href = '/login';
  }
}

/**
 * The only way the app talks to the backend (admin-web rule: all API calls go
 * through services → getRestClient). Adds the bearer token, serialises params and
 * body, unwraps `{ message, data }` and throws an ApiError on failure.
 */
const getRestClient = async <T = any>(
  url: string,
  options: FetchOptions = {},
): Promise<T> => {
  // a file upload goes as multipart: the browser sets the content type and boundary
  const multipart =
    typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    accept: 'application/json',
    ...(multipart ? {} : { 'content-type': 'application/json' }),
    ...(options.headers || {}),
  };
  const token = localStorage.getItem('token');
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const qs = queryString.stringify(options.params || {}, {
    skipNull: true,
    skipEmptyString: true,
  });
  const fullUrl = qs ? `${url}?${qs}` : url;

  let response: Response;
  try {
    response = await fetch(fullUrl, {
      method: options.method || 'GET',
      headers,
      body: multipart
        ? options.body
        : options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
    });
  } catch {
    throw {
      status: 0,
      message: 'Could not reach the server. Check your connection and retry.',
    } as ApiError;
  }

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && token) {
      handleSessionExpired();
    }
    throw {
      status: response.status,
      message: json.message || 'Something went wrong',
      code: json.code,
      details: json.details,
      existing: json.existing,
    } as ApiError;
  }
  return json.data as T;
};

/** An authenticated file (an uploaded document), opened in a new tab. */
export async function openAuthenticatedFile(url: string) {
  const token = localStorage.getItem('token');
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    const json = await response.json().catch(() => ({}));
    throw {
      status: response.status,
      message: json.message || 'Could not open the document',
    } as ApiError;
  }
  const blobUrl = URL.createObjectURL(await response.blob());
  window.open(blobUrl, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}

/** Downloads an authenticated file under the name the server gives (Content-Disposition), else `fallbackName`. */
export async function downloadAuthenticatedFile(
  url: string,
  fallbackName: string,
) {
  const token = localStorage.getItem('token');
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    const json = await response.json().catch(() => ({}));
    throw {
      status: response.status,
      message: json.message || 'Could not download the file',
    } as ApiError;
  }
  const match = /filename="([^"]+)"/.exec(
    response.headers.get('Content-Disposition') || '',
  );
  const name = match ? decodeURIComponent(match[1]) : fallbackName;
  const blobUrl = URL.createObjectURL(await response.blob());
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}

/** An authenticated file's bytes, for reading in the page. */
export async function getAuthenticatedBytes(url: string) {
  const token = localStorage.getItem('token');
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    throw {
      status: response.status,
      message: 'Could not read the file',
    } as ApiError;
  }
  return new Uint8Array(await response.arrayBuffer());
}

export default getRestClient;
