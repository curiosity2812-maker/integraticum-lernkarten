# Full system audit — checkpoint 01

Baseline main: 00ba891934159b52a87b308033959e4d21a04618
Backup: backup/pre-full-audit-2026-12-26
Working branch: audit/full-system-2026-12-26

Retrieved: index.html (8717 lines, not fully reviewed), firestore.rules (273), firebase.json (6), tests/catalog-senses.py (71, reviewed). Branch search returned 35 names with cursor; inventory incomplete.

## Findings
- AUD-001: tests/catalog-senses.py: existing catalogue test checks nonempty RU/UK glosses, question marks, selected German variants and fixtures; does not establish linguistic accuracy or all exercise modes/directions. Firebase deliberately excluded. Add independent linguistic fixtures, full mode/direction matrix, negative cases and emulator integration. Test execution pending.
- AUD-002: firestore.rules:64–69 permits signed-in users to read/list groups containing invitation codes. Review intended visibility and join flow; add emulator tests for unrelated users and authorized membership. Live rules not verified.
- AUD-003: firestore.rules:70 denies all direct group updates. Check alternate backend path; implement authorized field-limited rename if absent. Test owner, unrelated teacher, student and admin. No fix yet.

## Blockers
Local git clone failed DNS resolution of github.com. GitHub connector reads/writes work. Full tree, local tests, browser tests, Firebase backup and deployed-version verification pending. No production changes or data migration.

## Resume
Obtain full repository tree and history; inspect group rename branch and group join implementation; inspect learning engine and catalogue sources; run baseline tests in isolated environment. Keep A1–B1 scope, preserve progress, no release without owner approval.
