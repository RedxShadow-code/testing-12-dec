export interface MailboxMessage {
  id: string;
  sender: string;
  title: string;
  body: string;
  revealed: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SecretTelegramMessage {
  id: string;
  source: 'checkpoint' | 'mailbox' | 'surprise';
  sender: string;
  title: string;
  body: string;
  badge?: string;
  photoUrl?: string;
  receivedAt: number;
}

const STORAGE_KEY_SEEN_MAILBOX = 'tfy-seen-mailbox-ids-v1';

export function loadSeenMailboxIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SEEN_MAILBOX);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

export function markMailboxIdsSeen(ids: string[]): string[] {
  const existing = new Set(loadSeenMailboxIds());
  for (const id of ids) existing.add(id);
  const next = Array.from(existing).slice(-80);
  try {
    localStorage.setItem(STORAGE_KEY_SEEN_MAILBOX, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}
