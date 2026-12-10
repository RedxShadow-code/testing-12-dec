export interface AdminSessionInfo {
  sid: string;
  createdAt: number;
  expiresAt: number;
  lastSeenAt: number;
  authMethod: 'env-passcode' | 'scrypt-hash';
  googleEmail?: string;
  authScheme: string;
}

export async function adminFetch(
  input: string,
  sessionToken: string | null,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'TableNo27-Host');
  if (sessionToken && sessionToken.includes('.')) {
    headers.set('Authorization', `Bearer ${sessionToken}`);
  }
  return fetch(input, {
    ...init,
    credentials: 'include',
    headers,
  });
}
