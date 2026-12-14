# Security Specification & Threat Model — Private Gym Tracker & Routine

## 1. Data Invariants
1. **Exclusive Owner Isolation**: Only an authenticated Google user whose `request.auth.token.email == 'balakrishnan2k00@gmail.com'` AND `request.auth.token.email_verified == true` may read, list, create, update, or delete any document in `machineLogs`, `ownerSettings`, `routineCheckins`, `strengthLogs`, or `customRoutineItems`.
2. **Identity Binding**: Every document across all five collections must bind `ownerUid == request.auth.uid` and `ownerEmail == 'balakrishnan2k00@gmail.com'`.
3. **Strict Enumerations**: `machineType` may only be `'elliptical'` or `'treadmill'`; `splitId` may only be `'full-body' | 'push' | 'pull' | 'legs-core' | 'cardio-mix'`; `phase` may only be `'warmup' | 'weightlifting' | 'cardio' | 'ending'`.
4. **Immutable Audit Fields**: `ownerUid`, `ownerEmail`, and `createdAt` cannot be modified after creation. `createdAt` (on create) and `updatedAt` (on create/update) must strictly equal `request.time`.
5. **Bounded Payloads & Array Guarding**: Every string field has strict `.size()` bounds, numeric metrics have realistic physical bounds, and `completedIds` arrays are capped at `<= 80` string elements. No shadow/ghost fields are permitted (`hasOnly()`).
6. **Path ID Hardening**: Document IDs must match `^[a-zA-Z0-9_-]+$` and `size() <= 128`.

## 2. Adversarial "Dirty Dozen" Payloads Blocked by Rules
1. Unauthenticated read or list on any collection.
2. Authenticated user with a different verified email (`other@gmail.com`) attempting read/write.
3. Spoofed email (`balakrishnan2k00@gmail.com`) with `email_verified: false`.
4. Blanket `list` query without `where('ownerUid', '==', request.auth.uid)` filter.
5. `create` with `ownerUid` set to another UID (`identity spoofing`).
6. `create` on `machineLogs` with an invalid `machineType` or on `routineCheckins` with an invalid `splitId`.
7. `create` with shadow field `isAdmin: true` or `extraField: 1`.
8. `create` with client-forged `createdAt` timestamp not equal to `request.time`.
9. `create` with oversized `completedIds` (> 80 items) or non-string array element `[123]`.
10. `update` modifying `ownerUid`, `ownerEmail`, or `createdAt`.
11. `update` omitting `updatedAt == request.time` or injecting invalid types (e.g., `weightKg: "20"`).
12. `ownerSettings` write where path `{uid}` does not match `request.auth.uid`.
