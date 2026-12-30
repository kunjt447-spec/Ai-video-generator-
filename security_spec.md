# Security Specification — AI Video Studio Firestore Rules

## Data Invariants
1. Every document in `projects`, `generations`, `favoritePrompts`, and `creditLedger` has an immutable `ownerId` matching `request.auth.uid`.
2. `users/{userId}` contains private PII (`email`); only the owning verified user can read or update their profile.
3. Newly created `users/{userId}` documents cannot self-assign elevated paid plans (`plan` must be `'free'`, `dailyCredits <= 20`, `monthlyCredits <= 100`, `creditsUsed == 0`).
4. All timestamp fields (`createdAt`, `updatedAt`) strictly match `request.time`.
5. No client may inject extra/shadow fields (`hasOnly` enforced on create and `affectedKeys().hasOnly(...)` on update).
6. All document IDs match `^[a-zA-Z0-9_-]+$` and stay `<= 128` characters.
7. Terminal `generations` records cannot be mutated by clients; `creditLedger` entries are append-only immutable records.
8. Every `allow list` rule enforces `resource.data.ownerId == request.auth.uid` (no blanket signed-in list reads).

## Dirty Dozen Test Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/users/u1`.
2. Cross-user read on `/users/u2` by user `u1`.
3. Self-assigned paid plan on create: `{ uid: "u1", plan: "studio", dailyCredits: 9999, ... }`.
4. Shadow field injection on `/projects/p1`: `{ ..., isAdmin: true }`.
5. Spoofed `ownerId` on `/projects/p1`: `{ ownerId: "victim", ... }`.
6. Oversized document ID (`/projects/` + 200 `'a'` chars).
7. Oversized prompt (`prompt` length 5000 > 2000).
8. Forged client `createdAt` timestamp (non-`request.time`).
9. Updating immutable `ownerId` on `/projects/p1`.
10. Blanket list query on `/projects` without `where('ownerId', '==', uid)`.
11. Deleting or mutating an immutable `/creditLedger/e1` entry.
12. Email unverified token attempting write to `/projects/p1`.
