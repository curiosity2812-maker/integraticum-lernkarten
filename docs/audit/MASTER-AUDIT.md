# Full system audit — checkpoint 02 (2026-12-26, Europe/Zurich)

## Baseline and release boundary
- Main: `00ba891934159b52a87b308033959e4d21a04618`; existing backup branch `backup/pre-full-audit-2026-12-26` points to exactly this commit.
- Working branch: `audit/full-system-2026-12-26`, previous checkpoint `3fecceb0350b2ecfb0429ab8b0dffe377c6cb7d0`. This checkpoint extends it; main and Hosting are unchanged.
- All 96 tree entries / 83 blobs and 37 repository branches inventoried. 73 baseline textual blobs retrieved and checked by Git object SHA before changes (69 unchanged, four edited). Remaining: seven binary brand assets, two large original unverified JSON files and one source ZIP. Compact manifest's sourceBlob matches the primary original Git blob SHA; direct byte-for-byte original/compact comparison not executed.
- 657 unique commits reachable from previous audit checkpoint retrieved (including 656 from main; oldest 2026-11-22, f8e01169f841d395c77e260562095e30751e6b4b). Metadata and messages reviewed by subsystem, not every historical diff. Remaining branches' individual histories pending.
- Production: anonymous browser opened main page and public dictionary; visible counts 918 A1, 786 A2, 2,080 B1, 30,608 unknown, total 34,392. Search for `Was fehlt Ihnen` returned the full question with Russian question translation. Search for `fehlen` showed distinct verb meanings. The two production inline scripts have same UTF-16 lengths and FNV-1a checksums as baseline main: 689320/af64b06 and 78174/6adb2534. This is strong script-level correspondence, not a Firebase release ID or independent verification of deployed rules, data and CSS.
- No real user data was read, written, deleted or migrated. Firebase backup and restore are NOT verified.

## Architecture map (initial)
| Component | Source | Data flow |
|---|---|---|
| Client shell, UX, language and UI routing | index.html, integraticum.css | Local state/DOM, RU/DE UI |
| Catalogue | data/integraticum_a1_reviewed.json, data/integraticum_a2_reviewed.json, data/b1_catalog, data/legacy_compact, built-in CATALOG | Load files, adapt, merge by stable ID, alias, alignSense, cache/index; search visibility distinct from exercise admission |
| Learning engine | index.html exerciseRegistry, reviewedLexeme, hasLearningCard, lexicalQuestion, buildLearningQueue, sessionView | Pool -> queue -> display/evaluation -> progress; pre-existing saved queues refreshed on resume |
| Learning progress | reviewRecord, syncProgress, dailyPlanModel, reviewDiagnosticStats | Per-answer events -> review record, localStorage -> Firestore answers -> replay; stage policy untouched |
| Personal workspace | workspaceItems, workspaceCapture, workspaceResolve, syncWorkspace | localStorage sets/custom/settings/sessions, Firestore workspace and conflict copies |
| Authorization/course | modular script Firebase Auth + Firestore, firestore.rules, loadCourse | Auth profile controls role; groups/memberships, invitations/requests, courseSets, activity, calendar |
| Regression | tests/ (14 existing files), .github/workflows/ (8 workflows), firebase.test.json | Node function extraction; previously configured isolated Firebase emulator and browser workflows |
| Build/data import | scripts/ | Legacy acquisition, translation comparison/packing; raw original and archival ZIP not read in full |
| Older standalone prototype HTML | Integraticum_Lernkarten_0_3_1_index.html and Integraticum_Lernkarten_0_4_Auth_index.html | Retrieved; usage/deployment and historical diff review still pending |

## History landmarks (commit messages; diff review pending except current areas)
- 2026-11-23: dictionary build workflow 8bec1d8ca67e1aee055c2fea8df52200afca0aed.
- 2026-11-24: A1 reviewed vocabulary 120abd9b48648edafabfb3b31d81059c77a68431; teacher group grants 4df2cfa96b4b897e7bfa5c937bc06755e303cf7a; Firestore authorization tests 96ed9702e64474f6256ec7f7935571eee7e915c1; UID-specific data 04ea0babf347a8314a562428f1d4b529a8c8c94f.
- 2026-12-12: due-date scheduling and replay regression cf0abf0db495a7e6571f02de82ed5450ac901954 and d68143219035b56a8bed6632f4c8163603c0337a.
- 2026-12-25: ellipses and health phrase bae83942afe01f5f3b0274e0adc5f16bd8769d48; catalogue sense alignment 00ba891934159b52a87b308033959e4d21a04618.
- Separate feature/group-rename at 5d50d064e4704ada7edbc8e7a9bf17f41cdea31d is 3 commits ahead of main; modifies index.html and firestore.rules. Not merged or tested here.

## Current outcome
AUD-004 confirmed via failing isolated test; corrected on this audit branch. Every raw reserve record is excluded by the gate, but same-ID reviewed replacements remain eligible. No official data deleted; assembled catalogue IDs/aliases remain intact. Personal/teacher-authored cards deliberately remain separate and can use personal-comparison practice; historical user-created copies cannot reliably be classified by origin because existing metadata does not preserve a catalogue ID.
AUD-002/003 and AUD-005/006 remain open. See BUG-REGISTRY.md, DICTIONARY-QUALITY.md and TEST-REGISTRY.md.

## Resume — exact next work
1. Obtain/run isolated Firebase emulator and synthetic multi-role browser tests; no live database testing. Review group read/invitation boundary, join flow, and existing rename branch together. Do not deploy rules without migration/release checks.
2. Add fixtures for malformed workspace records, offline account transitions and sync conflicts; fix after reproduction.
3. Establish language-specific admission/translation lifecycle. 3,748 visible A1–B1 entries lack Ukrainian; do not call the existing fallback linguistic verification. Validate source evidence, all meanings and valid exercise directions in order A1, A2, B1.
4. Continue detailed source review from index.html authorization/workspace module (~8000 onward), firestore.rules, tests/firestore-rules.mjs and tests/browser.mjs; inspect group-rename diff and historical development diffs. Do not restart inventory.
5. Establish authenticated stage environment and backup/restore with owner-provided access, without changing real user data. Complete release gate only after all required QA.
