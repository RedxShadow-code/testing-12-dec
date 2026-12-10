/**
 * Phase 0 Rules Verification Spec for Table No. 27 Firestore Security Rules.
 * Covers all 12 "Dirty Dozen" adversarial payloads defined in security_spec.md.
 */

export interface DirtyDozenCase {
  id: number;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    collection: 'public_config/site',
    operation: 'update',
    auth: null,
    payload: { day12Mode: 'public' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    collection: 'host_drafts/day-12',
    operation: 'get',
    auth: { uid: 'spoof-1', email: 'lofiboy468@gmail.com', email_verified: false },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    collection: 'host_drafts',
    operation: 'list',
    auth: { uid: 'visitor-1', email: 'visitor@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    collection: 'admins/visitor-1',
    operation: 'create',
    auth: { uid: 'visitor-1', email: 'visitor@example.com', email_verified: true },
    payload: { email: 'visitor@example.com', role: 'admin' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    collection: 'checkpoints/day-12',
    operation: 'create',
    auth: { uid: 'visitor-1', email: 'visitor@example.com', email_verified: true },
    payload: { day: 12, salt: 'AAAA', iv: 'AAAA', ct: 'AAAA', isPublic: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    collection: 'guestbook_notes/note-1',
    operation: 'create',
    auth: null,
    payload: { id: 'note-1', author: 'A', note: 'Hi', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    collection: 'guestbook_notes/note-2',
    operation: 'create',
    auth: null,
    payload: { id: 'note-2', author: 'A', note: 'Hi', createdAt: 123456 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    collection: 'guestbook_notes/note-3',
    operation: 'create',
    auth: null,
    payload: { id: 'note-3', author: 'A', note: 'Hi', publicVisible: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    collection: 'guestbook_notes/../../evil',
    operation: 'create',
    auth: null,
    payload: { id: '../../evil', author: 'A', note: 'Hi' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    collection: 'mailbox_messages/msg-secret',
    operation: 'get',
    auth: { uid: 'visitor-1', email: 'visitor@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    collection: 'guestbook_notes/note-1',
    operation: 'delete',
    auth: { uid: 'visitor-1', email: 'visitor@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    collection: 'checkpoints/day-12',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'lofiboy468@gmail.com', email_verified: true },
    payload: { day: 99, salt: 'AAAA', iv: 'AAAA', ct: 'AAAA', isPublic: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    collection: 'checkpoint_activity',
    operation: 'list',
    auth: { uid: 'visitor-1', email: 'visitor@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    collection: 'checkpoint_activity/day-12',
    operation: 'get',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 15,
    collection: 'checkpoint_activity/day-99',
    operation: 'create',
    auth: null,
    payload: { day: 99, cardTitle: 'Fake', shadowField: true },
    expectedResult: 'PERMISSION_DENIED',
  },
];
