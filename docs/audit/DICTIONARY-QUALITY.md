# Dictionary quality registry — checkpoint 02

## Raw sources (Git-verified compact and reviewed JSON)
| Source | Rows | Unique IDs | Missing Ukrainian | Missing source evidence |
|---|---:|---:|---:|---:|
| A1 JSON | 832 | 832 | 796 | 0 |
| A2 JSON | 630 | 630 | 630 | 0 |
| B1 source files | 3659 | 3659 | 3659 | 0 |
| Compact legacy | 31061 | 31061 | 31061 (schema lacks UK) | not equivalent to reviewed evidence |

B1 manifest: 1006 aliases, 2653 non-alias entries. Legacy raw labels: A1 902, A2 700, B1 1591, blank 27868; **all 31061 source rows have translation_verified=false**. Raw and assembled counts differ due to same-ID replacement, aliases, level evidence and stable-ID retention. Never add raw counts and call them approved vocabulary. Raw sourceBlob equals primary original Git blob SHA, but direct original/compact byte parity not yet tested.

## Actual assembled catalogue (production loader/function extraction, synthetic local; checked in tests/catalog-admission.mjs)
- Stored IDs: 35566 unique; search-visible IDs: 34392; hidden duplicates/aliases: 1174.
- Visible CEFR unknown: 30608 (also observed in live anonymous browser).
- Existing explicit learningBlocked flag: 1090 (includes prior ambiguity and sense quarantines). Not a complete defect count.
- Admission on audit branch: 3784; restricted official remainder is retained by stable ID, not deleted.
| Level | Visible, level-verified | Technically eligible after gate | Missing UK |
|---|---:|---:|---:|
| A1 | 918 | 918 | 882 |
| A2 | 786 | 786 | 786 |
| B1 | 2080 | 2080 | 2080 |
| Total | 3784 | 3784 | 3748 |

Technical eligibility uses existing level/source-review flags plus validity, not independent linguistic verification. No cards newly marked linguistically verified. No B1+, B2, C1 expansion. The raw legacy regression checks all source rows are gated **before** approved replacements take place. Personal/teacher cards remain a separate source and must not be represented as officially verified.

## Source lifecycle
Present module has source flags, not the complete verified lifecycle. A full per-card registry (source -> structural review -> language review -> exercise/direction tests -> admission/quarantine) must still be implemented. The full linguistic audit is open for all 3784 A1–B1 cards, not just previously reported problem records. Context training raw count 1000; thematic sets 291. Context eligibility and per-item linguistic checks pending.
