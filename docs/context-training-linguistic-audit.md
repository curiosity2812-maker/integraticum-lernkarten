# Context training linguistic audit

Dataset: `data/context_training/reviewed.json` (1,000 rows, order preserved).

- Pass 1, rows 1–200 inclusive: editorial review of prompt, target answer, distractors, grammatical naturalness and suitability for assigned level. 27 rows changed (2, 18, 35, 50, 51, 52, 53, 59, 68, 71, 73, 76, 94, 130, 135, 136, 144, 154, 155, 157, 166, 171, 175, 188, 192, 193, 199). A1: 32; A2: 36; B1: 132.
- Data commit: 7e9555e4028da82370aa0283894f46dc5daa1ec5.
- Full-file structural validation: 1,000 rows; no malformed blank or option lists; IDs and order unchanged.
- This is an initial linguistic/editorial pass, not independent dictionary/CEFR certification. Browser regression testing remains pending.
- Next pass: rows 201–400. Do not deploy to production until audit and testing are complete.
