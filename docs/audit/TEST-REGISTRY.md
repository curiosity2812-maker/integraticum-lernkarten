# Test registry — checkpoint 02

Execution: Node v24.24.0 in local isolated workspace; no user accounts, no production writes. Original eight Node suites were run successfully at baseline. New admission test initially failed on an official reserve fixture (true instead of false). After code change, it passed across 31,061 raw rows and all assembled catalogue entries. During development the old queue fallback assertion exposed a changed behavior; pending quarantined items are now retained and explicitly skipped without recording a result, and the regression was updated to assert this preservation.

| Test | Baseline | Final audit branch |
|---|---|---|
| tests/spaced-review.mjs | PASS | PASS |
| tests/review-diagnostics.mjs | PASS | PASS |
| tests/review-history.mjs | PASS | PASS |
| tests/swiss-orthography.mjs | PASS (95 checks) | PASS |
| tests/learning-engine-integration.mjs | PASS | PASS |
| tests/learning-audio-matching.mjs | PASS (33 + 90 checks) | PASS |
| tests/learning-lexical-relations.mjs | PASS | PASS |
| tests/learning-quality.mjs | PASS (92,967 assertions; legacy checks separately) | PASS |
| tests/catalog-admission.mjs | FAIL (new fixture exhibited defect) | PASS (31,061 raw rows excluded, 35,566 assembled IDs, 3,784 eligible; 2 due, 2 new in fixture; existing records unchanged) |

Old tests/learning-quality.mjs formerly expected corrected reserve entries to remain trainable. These expectations have been changed to assert corrected presentation with continued exclusion, while all answer-evaluation regression checks still execute. tests/catalog-senses.py expected corrected reserve entries eligible and was updated correspondingly (not successfully executed: browser launch failed). No tests removed. Local Python Playwright exists but /usr/bin/chromium references an absent /usr/lib/chromium/chromium executable. Actual test attempt exit 1: TargetClosedError. No claim of branch browser pass. Firebase npm dependencies and emulator unavailable locally. CI on audit branch requested via workflow configuration; actual run status must be checked.

Production anonymous browser: public homepage, dictionary navigation, counts and health phrase search PASS as observed. Exact deployed inline-script fingerprint matches baseline; no authenticated/role/sync/multi-device tests were performed. No release.
