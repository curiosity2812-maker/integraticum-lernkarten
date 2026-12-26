# Linguistic audit — release 26

Release 26 must remain unpublished until explicit approval. Expected inventory: 35,566 records; reconcile against actual snapshot before audit.

Technical and linguistic statuses must be independent. Technical tests must never set linguistic approval. Legacy verified flags are not evidence of linguistic review.

Per-record criteria: German spelling, part of speech, gender/article, plural, verb forms, reflexivity and government, comparison, Russian translation, Ukrainian translation, example semantics, exercise/expected answer alignment, CEFR, semantic duplicates.

Each criterion: pending, pass, fail, not_applicable (with reason), needs_expert. Record ID, source revision, evidence, reviewer, review date, corrections and recheck required. Any linguistic content change invalidates prior approval. Approval requires explicit linguistic review and all applicable criteria passed; unresolved issues block approval. Preserve original IDs and learning history; never automatically merge semantic duplicates.

Workflow: snapshot and inventory; technical screening; individual linguistic review; corrections; independent recheck; regression tests; release approval. Track counts separately. No deployment from this audit branch.

Initial reviewed count: 0. Actual inventory and database access not yet verified. This document specifies requirements, not implemented enforcement.
