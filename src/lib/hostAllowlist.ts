export const HOST_ADMIN_EMAIL = 'scquanta@gmail.com';
export const HOST_ADMIN_EMAILS = [
  'scquanta@gmail.com',
  'lofiboy468@gmail.com',
  'fsktehrsulyudul@gmail.com',
] as const;

export interface HostEmailLikeUser {
  email?: string | null;
  emailVerified?: boolean | null;
}

export function isVerifiedHostFirebaseUser(
  user: HostEmailLikeUser | null | undefined
): boolean {
  if (!user) return false;
  const normalized = (user.email || '').trim().toLowerCase();
  return (
    Boolean(user.emailVerified) &&
    (HOST_ADMIN_EMAILS as readonly string[]).includes(normalized)
  );
}
