# Automated catalog audit

Run `node scripts/audit_catalog.mjs --output=audit/catalog-automated-audit.json` from the project root. This audit uses the actual catalog loading, normalization, duplicate handling, eligibility and reference-validation code extracted from `index.html`. It runs in Node without a DOM, credentials, browser, network requests or Firebase. Both compact storage and the primary fallback are loaded through production functions; their entire assembled catalogs must be identical.

The JSON report separates integrity failures (nonzero exit status) from data completeness and editorial queues. An alias remains addressable by ID even when hidden in dictionary search. A held card remains in the dictionary for old references but is excluded from learning. A CEFR-verified card is not automatically verified in Ukrainian. An exact duplicate candidate or grammar-exercise parser exclusion is not automatic evidence of a linguistic error. Do not delete cards or fabricate translations based on these flags.

The checked-in baseline records all 35,566 assembled cards. One inconsistent A1 display field for `a1-unter-threshold-reviewed` was synchronized with its existing authoritative `translations_ru` array; the runtime catalog digest was unchanged. The Swiss orthography regression's script-tag assertion now explicitly allows exactly the two dictionary helpers and the two original application scripts, in order.

The dedicated GitHub Actions workflow executes this audit and the static regression suite without deployment or access to student accounts. The browser and emulator regressions remain a separate stage. The report's Ukrainian fallbacks and published-set snapshot limitations are open product/code issues, not corrected by this audit.
