// Typed client API wrapper — stores Bearer session token strictly in memory (plus HttpOnly cookie on server)

let inMemoryAuthToken = '';

export function setInMemoryAuthToken(token: string) {
  inMemoryAuthToken = token;
}

export function clearInMemoryAuthToken() {
  inMemoryAuthToken = '';
}

function getGuestCartSessionId(): string {
  try {
    let id = localStorage.getItem('pt_guest_cart_session');
    if (!id) {
      id = `guest-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem('pt_guest_cart_session', id);
    }
    return id;
  } catch {
    return 'guest-default';
  }
}

export async function apiRequest<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'PakTajaratSPA');
  headers.set('X-Cart-Session', getGuestCartSessionId());

  if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (inMemoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : await response.text();

  if (!response.ok) {
    const msg = typeof data === 'object' && data?.error ? data.error : `Request failed (${response.status})`;
    throw new Error(msg);
  }

  return data as T;
}
