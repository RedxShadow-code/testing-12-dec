# Security Specification — Table No. 27 Firestore Rules

## 1. Data Invariants
1. **Admin Authority & Email Verification**: All admin-only writes (`public_config`, `checkpoints`, `host_drafts`, `stickers`, `mailbox_messages`, `admins`) and all reads on `host_drafts` and unrevealed `mailbox_messages` require `request.auth != null && request.auth.token.email_verified == true` matching the verified host email (`lofiboy468@gmail.com`) or an explicit `admins/{uid}` entry.
2. **No Plaintext Secret Leakage**: `checkpoints/{dayId}` stores ONLY AES-GCM ciphertext (`salt`, `iv`, `ct`) and `day` (1–12). Plaintext checkpoint drafts and remembered codes live strictly in `host_drafts/{draftId}`, which denies all non-admin reads (`get` and `list`).
3. **Strict Shape & Size Bounds**: Every string field enforces `.size()` limits, every ID path variable enforces `isValidId()`, and every `create` validates exact required and allowed keys (`hasAll` + `hasOnly`).
4. **Server Timestamps**: `createdAt` and `updatedAt` must equal `request.time`; client-forged timestamps are rejected.
5. **Guestbook Lock Enforcement**: Public visitors may create `guestbook_notes` only when `public_config/site.guestbookLocked == false`, with `publicVisible == true` and strict length bounds; reading sealed mailbox/guestbook entries is blocked for non-admins.
6. **Mailbox Isolation**: Non-admins can `get` or `list` `mailbox_messages` only when `resource.data.revealed == true`.
7. **Checkpoint Activity Write-Only Telemetry**: Visitors may record code-unlock and wax-seal view events in `checkpoint_activity/day-{1..12}` only for configured checkpoints (or public Day 12), with server timestamps and monotonic counters; reading or listing `checkpoint_activity` is strictly restricted to verified host/admins.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. Unauthenticated write to `public_config/site` (`day12Mode: "public"`).
2. Unverified email claim (`email: "lofiboy468@gmail.com"`, `email_verified: false`) attempting to read `host_drafts/day-12`.
3. Non-admin authenticated user attempting to `list` `host_drafts`.
4. Non-admin authenticated user attempting to `create` `admins/{uid}` (self-privilege escalation).
5. Non-admin user creating `checkpoints/day-12` with forged ciphertext.
6. Shadow field injection on `guestbook_notes/{id}` (`isAdmin: true` or `ghostField: 1`).
7. Client-forged `createdAt` timestamp on `guestbook_notes/{id}` (`createdAt: 123456`).
8. Creating a `guestbook_notes/{id}` document when `public_config/site.guestbookLocked == true`.
9. Oversized document ID (`> 128` chars or invalid characters like `..`) on `guestbook_notes/{id}`.
10. Non-admin `get` or `list` on unrevealed `mailbox_messages` (`revealed == false`).
11. Non-admin `update` or `delete` on an existing `guestbook_notes/{id}`.
12. Value poisoning on `checkpoints/day-12` (`day: 99` or `ct` exceeding `750000` chars).
13. Non-admin `get` or `list` on `checkpoint_activity` (`checkpoint_activity/day-12`).
14. Visitor forging `checkpoint_activity/day-99` (out-of-range ID or mismatched `day`) or adding a shadow field.
15. Visitor forging client timestamp on `checkpoint_activity/day-12` or writing telemetry when no parent checkpoint exists.
