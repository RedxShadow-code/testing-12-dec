# Security Summary

**Reviewed Files**: 6 (`server.ts`, `src/components/AdminPanelModal.tsx`, `src/App.tsx`, `src/components/GuestbookSection.tsx`, `src/lib/crypto.ts`, `package.json`)
**Issues Resolved**: 5

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Session Revocation | `server.ts` / `src/components/AdminPanelModal.tsx` | 489 | Clicking "Lock Vault" only cleared the client token without invalidating the signed token on the server. | High | Fixed | Added server-side `tokenVersion` tracking and `POST /api/admin/logout` so locking the vault or rotating the passcode immediately revokes all active tokens, plus shortened token lifetime to 4 hours. |
| Passcode Strength & Rate Limiting | `server.ts` / `src/components/AdminPanelModal.tsx` | 200 | Weak 6-character passcodes were accepted on first-run setup, rate limiting allowed 30 guesses per 15 minutes with an unbounded map, and there was no passcode rotation control. | High | Fixed | Required 8+ characters with letters and numbers/symbols on setup/rotation, tightened failed login throttling to 5 attempts per 15 minutes with bounded map pruning and `Retry-After`, and added `POST /api/admin/change-passcode`. |
| Same-Origin & Cache Headers | `server.ts` | 390 | Host API mutations lacked cross-origin header checks and `no-store` cache directives. | Medium | Fixed | Enforced `Cache-Control: no-store` on `/api/admin/*`, `X-Content-Type-Options: nosniff` on `/api/*`, and same-host `Origin` verification on host mutations. |
| Unsafe / Internal Image URLs | `server.ts` | 917 | Opening Polaroid and Day 12 media URL inputs lacked complete internal/loopback host and credential filtering. | Medium | Fixed | Added `sanitizeSafeMediaUrl` to validate relative paths, strict PNG/JPEG/WebP data URLs, and public `http(s)` URLs while rejecting loopback, private, and link-local hosts or embedded credentials. |
| Sealed Guestbook Data Exposure | `server.ts` / `src/App.tsx` | 450 | `/api/public-state` returned full visitor guestbook notes and signature images even while the Guestbook was sealed. | Medium | Fixed | Withheld `guestbookNotes` (`[]`) whenever `guestbookLocked` is enabled while still providing `guestbookCount` for the padlock status label. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Host Passcode & Secrets | `server.ts` | Passcodes are verified only on the server using `scrypt` per-user salts or timing-safe SHA-256 comparison against `process.env.ADMIN_PASSCODE`. |
| Session Storage | `src/App.tsx` | Host Bearer tokens are kept strictly in React component memory and never written to `localStorage` or `sessionStorage`. |
| Dependency Audit | `package.json` / `bun.lock` | Verified 261 packages via `bun audit` with 0 reported vulnerabilities. |

## PoC Verification

### Unrevoked Host Session Token After Vault Lock

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Server-Side Session Invalidation |
| Impact | High |
| Affected File | `server.ts:489` |
| Test Scenario | Replaying a previously valid `Authorization: Bearer <token>` header to `GET /api/admin/overview` after calling `POST /api/admin/logout`. |

#### How It Was Fixed
Added `tokenVersion` to the server-persisted store, embedded `ver: tokenVersion` inside every HMAC-signed Bearer token, incremented `tokenVersion` inside `POST /api/admin/logout` and `POST /api/admin/change-passcode`, and enforced `decoded.ver === store.tokenVersion` inside `verifyAdminToken`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Host clicks "Lock Vault" in `AdminPanelModal.tsx`, sending `POST /api/admin/logout` with the current Bearer token. | `server.ts` verifies the token, increments `store.tokenVersion`, and writes the store. |
| 2 | A request replays the old Bearer token (`ver: 1`) against `GET /api/admin/overview`. | `requireAdmin` reads `store.tokenVersion` (`2`) and calls `verifyAdminToken(token, 2)`. |
| 3 | `verifyAdminToken` compares `decoded.ver` (`1`) with `expectedTokenVersion` (`2`). | **Handled Safely** (`401 Host authentication required.`) |

#### Conclusion
**Fix Verified** - Replayed tokens from locked or rotated sessions are rejected on the server immediately after logout or passcode rotation.

### Sealed Guestbook Data Read & Internal Media URL Rejection

#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive Data Exposure While Locked & Unsafe Media URL |
| Impact | Medium |
| Affected File | `server.ts:450`, `server.ts:346` |
| Test Scenario | `GET /api/public-state` while `guestbookLocked: true`, and `PUT /api/admin/birthday-settings` with `openingPhotoUrl: "http://169.254.169.254/latest/meta-data/"`. |

#### How It Was Fixed
`/api/public-state` replaces `guestbookNotes` with `[]` whenever `store.guestbookLocked` is true, and `sanitizeSafeMediaUrl` rejects loopback, private, and link-local addresses on both `day12.mediaUrl` and `openingPhotoUrl`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unauthenticated client calls `GET /api/public-state` while Guestbook is sealed. | `store.guestbookLocked` is true, so response emits `guestbookNotes: []` alongside `guestbookCount`. |
| 2 | Authenticated mutation submits `http://169.254.169.254/latest/meta-data/` to `PUT /api/admin/birthday-settings`. | `sanitizeSafeMediaUrl` invokes `isPrivateOrLoopbackHost("169.254.169.254")` and returns `null`. |
| 3 | Handler returns `400` without modifying `store.openingPhotoUrl`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Sealed guestbook entries remain hidden until unlocked by the host, and unsafe internal/link-local media URLs are rejected before storage.
