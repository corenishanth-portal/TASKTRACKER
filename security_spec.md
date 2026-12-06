# Security Specification — TaskTrack (Work, Step & Duration Tracker)

## 1. Data Invariants
1. **Superadmin Authority**: Only verified Superadmins (`admins/{uid}` or `nishanthv041@gmail.com`) can add Staff/Lead accounts, promote a Next-Important Lead, or delete records.
2. **Work Creation & Assignment**: Superadmins and designated Leads (`leadId == request.auth.uid`) can create Works and assign staff; Staff can only update active status, progress, and step completion on works where `request.auth.uid in existing().staffIds`.
3. **Terminal State Locking**: Once a Work reaches `status == "completed"`, non-Admin updates are blocked so final `totalDurationSeconds` cannot be tampered with.
4. **PII Isolation**: User records containing `email` and `phone` are readable only by the user themselves, Superadmin, or their Lead.
5. **Work Messaging Integrity**: Messages under `/works/{workId}/messages/{messageId}` require the sender to be a participant (`staffIds`, `leadId`, or Superadmin) and `senderId == request.auth.uid`.
6. **Temporal Integrity**: `createdAt == request.time` on creation; `updatedAt == request.time` on update.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Role Escalation**: Staff user creates `/users/staff_x` with `role: "admin"` or `isNextImportantLead: true`.
2. **Ghost Field Shadow Update**: Staff updates `/works/w1` with `{ status: "ongoing", hiddenAdminFlag: true, updatedAt: serverTimestamp() }`.
3. **Forged Message Sender**: Staff `staff_1` posts a message in `/works/w1/messages/m1` with `senderId: "admin_1"`.
4. **Unverified Email Spoof**: Unverified token (`email_verified: false`) attempts user creation.
5. **Orphaned Work Message**: Posting a message under non-existent `/works/missing_work/messages/m1`.
6. **ID Poisoning**: Creating `/works/${"x".repeat(200)}`.
7. **1MB String Exhaustion**: Posting a 5,000-character message body (> 600 char limit).
8. **Post-Completion Duration Tampering**: Staff updates `totalDurationSeconds` on a completed work.
9. **Unauthorized Work Creation**: Staff creates a Work directly under `/works/w_unauth`.
10. **PII Directory Scraping**: Staff runs `getDocs(collection(db, "users"))` to scrape phone numbers and emails.
11. **Backdated Timestamp Forgery**: Creating a work with client-supplied `createdAt`.
12. **Non-Assigned Staff Work Mutation**: Staff `staff_2` attempts to start or complete a work assigned only to `staff_1`.
