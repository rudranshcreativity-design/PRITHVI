# PRITHVI Firestore Security Specification (Phase 0)

## 1. Data Invariants
- Users may only create/read their own `/users/{userId}` document with default role `citizen`; they may never self-assign elevated roles (`super_admin`, `disaster_authority`, etc.).
- Private contact PII under `/users/{userId}/private/{docId}` is readable/writable strictly by the owner or verified admin.
- Citizen reports (`/citizen_reports/{reportId}`) must have `authorUid == request.auth.uid`, valid bounded strings, `consentGiven == true`, valid server timestamp `createdAt == request.time`, and start in status `Submitted`.
- Report status transitions past `Submitted` require verified admin/authority role. Once status reaches terminal state `Resolved` or `Rejected`, non-admins cannot modify it.
- Alerts (`/alerts/{alertId}`) and Recovery Tasks (`/recovery_tasks/{taskId}`) can only be mutated by verified admins or their authorized creator within allowed fields.
- Audit logs (`/audit_logs/{eventId}`) are append-only: creates require `actorUid == request.auth.uid` and `createdAt == request.time`; updates and deletes are denied.
- No collection uses blanket `allow read, write: if true` or unverified email checks.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-assigned admin**: Create `/users/u1` with `role: "super_admin"`.
2. **Role escalation update**: Update `/users/u1` changing `role` from `"citizen"` to `"disaster_authority"`.
3. **Spoofed author**: Create `/citizen_reports/r1` with `authorUid: "someone_else"`.
4. **Shadow ghost field**: Create `/citizen_reports/r1` containing extra key `isVerified: true`.
5. **Unconsented report**: Create `/citizen_reports/r1` with `consentGiven: false`.
6. **Fake timestamp**: Create `/citizen_reports/r1` with client `createdAt: "2020-01-01T00:00:00Z"`.
7. **Status shortcut**: Create `/citizen_reports/r1` directly with `status: "Verified"`.
8. **ID poisoning**: Create `/citizen_reports/` + 200-character invalid ID with spaces/symbols.
9. **Value poisoning**: Update `/citizen_reports/r1` setting `description` to 2000-character string.
10. **PII blanket get**: Read `/users/other_user/private/info` as non-owner citizen.
11. **Unverified admin email spoof**: Request admin access where `email_verified == false`.
12. **Audit log tamper**: Update or delete `/audit_logs/ev1` as regular user or admin.
