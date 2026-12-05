# Context training linguistic audit

Dataset: `data/context_training/reviewed.json` (1,000 rows, order preserved).

- Pass 1, rows 1–200 inclusive: editorial review of prompt, target answer, distractors, grammatical naturalness and suitability for assigned level. 27 rows changed (2, 18, 35, 50, 51, 52, 53, 59, 68, 71, 73, 76, 94, 130, 135, 136, 144, 154, 155, 157, 166, 171, 175, 188, 192, 193, 199). A1: 32; A2: 36; B1: 132.
- Data commit: 7e9555e4028da82370aa0283894f46dc5daa1ec5.
- Full-file structural validation: 1,000 rows; no malformed blank or option lists; IDs and order unchanged.
- This is an initial linguistic/editorial pass, not independent dictionary/CEFR certification. Browser regression testing remains pending.

- Pass 2, rows 201–400 inclusive: editorial review of prompts, answer uniqueness, distractors, naturalness and target meaning. 43 rows changed (201, 202, 205, 210, 212, 213, 218, 224, 229, 231, 234, 238, 241, 244, 247, 250, 259, 269, 273, 281, 282, 283, 285, 287, 290, 294, 297, 299, 300, 304, 309, 320, 337, 344, 347, 355, 358, 364, 376, 382, 383, 388, 396). Data commit: 2b476f2dc8470b7a39fa4c76f30b810409309093.
- Cumulative progress: 400/1000; 70 revised rows. Full-file structural checks passed; all IDs and row order retained. Independent dictionary/CEFR confirmation and browser regression testing remain pending.
- Next pass: rows 401–600. Do not deploy to production until audit and testing are complete.
