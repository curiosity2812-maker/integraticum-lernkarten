# Automated catalog audit

Run `node scripts/audit_catalog.mjs --output=audit/catalog-automated-audit.json` from the project root. This audit uses the actual catalog loading, normalization, duplicate handling, eligibility and reference-validation code extracted from `index.html`. It runs in Node without a DOM, credentials, browser, network requests or Firebase. Both compact storage and the primary fallback are loaded through production functions; their entire assembled catalogs must be identical.

The JSON report separates integrity failures (nonzero exit status) from data completeness and editorial queues. An alias remains addressable by ID even when hidden in dictionary search. A held card remains in the dictionary for old references but is excluded from learning. A CEFR-verified card is not automatically verified in Ukrainian. An exact duplicate candidate or grammar-exercise parser exclusion is not automatic evidence of a linguistic error. Do not delete cards or fabricate translations based on these flags.

The checked-in baseline records all 35,566 assembled cards. One inconsistent A1 display field for `a1-unter-threshold-reviewed` was synchronized with its existing authoritative `translations_ru` array; the runtime catalog digest was unchanged. The Swiss orthography regression's script-tag assertion now explicitly allows exactly the two dictionary helpers and the two original application scripts, in order.

The dedicated GitHub Actions workflow executes this audit and the static regression suite without deployment or access to student accounts. The browser and emulator regressions remain a separate stage. The report's Ukrainian fallbacks and published-set snapshot limitations are open product/code issues, not corrected by this audit.

## Language isolation follow-up

The version 2 audit additionally checks every final card in both translation languages. A missing value must produce an empty exercise gloss, must not be eligible for learning in that language, and must never display the other language as the requested translation. The original `catalog-automated-audit.json` remains the pre-fix checkpoint; `catalog-translation-language.json` records the follow-up. The runtime catalog digest is unchanged: this is a code fix, not the creation of Ukrainian translations.

In the dictionary, both languages remain available when explicitly labelled, and absent translations are reported. Candidates for all learning sources, daily plans, review counts and pending exercises use the selected language. Saved sessions with stale language-dependent questions are regenerated only for pending items; completed answers and IDs are preserved, and a session with no remaining eligible cards is kept unchanged for resuming in the original language. The user's historical progress is not reset. Any fully unverifiable exercise is rejected rather than translated from the other language.
