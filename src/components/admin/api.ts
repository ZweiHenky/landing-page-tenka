const API = (import.meta.env.PUBLIC_API_URL || 'https://api.tenka.studio').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function apiRequest<T>(path: string, body?: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method: body ? 'POST' : 'GET', credentials: 'include', cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20_000)]) : AbortSignal.timeout(20_000),
  });
  const json = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, json?.error || json?.message || 'No se pudo completar la solicitud.');
  return json as T;
}

export async function signIn() {
  const callbackURL = new URL('/admin', window.location.origin).href;
  const result = await apiRequest<{ url?: string }>('/api/auth/sign-in/social', {
    provider: 'google', callbackURL, errorCallbackURL: `${callbackURL}?authError=1`, disableRedirect: true,
  });
  if (!result.url) throw new Error('Google no devolvió una URL de acceso. Intenta de nuevo.');
  const destination = new URL(result.url);
  if (destination.protocol !== 'https:' || destination.hostname !== 'accounts.google.com') {
    throw new Error('La URL de inicio de sesión no es válida.');
  }
  window.location.assign(destination.href);
}
