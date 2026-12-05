# Context training linguistic audit

Dataset: `data/context_training/reviewed.json` (1,000 rows, order preserved).

- Pass 1, rows 1–200 inclusive: editorial review of prompt, target answer, distractors, grammatical naturalness and suitability for assigned level. 27 rows changed (2, 18, 35, 50, 51, 52, 53, 59, 68, 71, 73, 76, 94, 130, 135, 136, 144, 154, 155, 157, 166, 171, 175, 188, 192, 193, 199). A1: 32; A2: 36; B1: 132.
- Data commit: 7e9555e4028da82370aa0283894f46dc5daa1ec5.
- Full-file structural validation: 1,000 rows; no malformed blank or option lists; IDs and order unchanged.
- This is an initial linguistic/editorial pass, not independent dictionary/CEFR certification. Browser regression testing remains pending.

- Pass 2, rows 201–400 inclusive: editorial review of prompts, answer uniqueness, distractors, naturalness and target meaning. 43 rows changed (201, 202, 205, 210, 212, 213, 218, 224, 229, 231, 234, 238, 241, 244, 247, 250, 259, 269, 273, 281, 282, 283, 285, 287, 290, 294, 297, 299, 300, 304, 309, 320, 337, 344, 347, 355, 358, 364, 376, 382, 383, 388, 396). Data commit: 2b476f2dc8470b7a39fa4c76f30b810409309093.
- Cumulative progress: 400/1000; 70 revised rows. Full-file structural checks passed; all IDs and row order retained. Independent dictionary/CEFR confirmation and browser regression testing remain pending.

- Pass 3, rows 401–600 inclusive: editorial review of prompts, target meanings, answer uniqueness, grammar and distractors. 53 rows changed (401, 408, 412, 414, 418, 425, 432, 437, 438, 443, 447, 448, 450, 458, 461, 465, 467, 471, 479, 483, 489, 492, 496, 500, 504, 505, 511, 517, 518, 529, 531, 535, 539, 543, 548, 554, 556, 557, 558, 563, 566, 567, 570, 571, 577, 579, 581, 585, 587, 588, 593, 596, 598). Data commit: 03e9bc2db5b8b823f89417e9049c33f848f50c02.
- Cumulative progress: 600/1000; 123 revised rows. Structural validation passed; IDs and order unchanged. Independent dictionary/CEFR confirmation and browser regression testing remain pending.

- Pass 4, rows 601–800 inclusive: editorial review of prompts, lexical distinctions, grammar, Russian glosses, distractors and answer uniqueness. 69 rows changed (603, 605, 606, 620, 621, 622, 623, 624, 625, 629, 631, 634, 636, 640, 643, 644, 646, 648, 654, 656, 657, 661, 664, 667, 671, 673, 678, 679, 686, 690, 698, 699, 700, 704, 709, 710, 713, 720, 722, 723, 724, 727, 731, 733, 735, 736, 738, 742, 747, 748, 750, 754, 756, 759, 768, 770, 771, 772, 776, 778, 780, 782, 783, 787, 794, 796, 797, 798, 800). Data commit: 6ed744e615cfb67fdd50598ac0df3856cf45456f.
- Cumulative progress: 800/1000; 192 revised rows. Structural validation passed; IDs and order unchanged. Independent dictionary/CEFR confirmation and browser regression testing remain pending.

- Pass 5, rows 801–1000 inclusive: editorial review of prompts, grammar, target senses, Russian glosses and answer alternatives. 66 rows changed (801, 802, 804, 805, 808, 809, 812, 813, 815, 817, 820, 824, 828, 831, 833, 834, 838, 839, 840, 846, 849, 850, 858, 859, 860, 862, 867, 868, 869, 871, 872, 882, 883, 884, 886, 887, 888, 894, 898, 902, 903, 908, 916, 925, 927, 932, 936, 938, 940, 948, 952, 954, 956, 960, 963, 968, 974, 977, 980, 984, 985, 986, 995, 998, 999, 1000). Data commit: 75d19f1478fc0536f4387fa28fe5e64e56b1dfce.
- First editorial pass complete: 1000/1000; 258 rows revised against the original 1000-row checkpoint. A1 173; A2 166; B1 661. Structural validation: zero malformed blanks/options and zero exact ID/prompt duplicates; all IDs and order retained.
- Next: independently verify lexical senses, government and CEFR against dictionary and source evidence, then run automated and browser regression tests. Do not deploy to production until audit and testing are complete.

## Catalog evidence cross-check
- All 1,000 rows resolve to 958 distinct non-alias cards in the reviewed A1/A2/B1 catalogs (5,121 distinct catalog IDs). Zero missing IDs, level conflicts or missing source-evidence fields. Evidence per exercise: 173 A1 source-reference arrays; 168 level+meaning reference objects; 659 previously rechecked source records. This verifies consistency with stored evidence, not a fresh independent verification of every dictionary entry.
- Reviewed all 147 government/preposition entries against catalog grammar hints. Checked 36 lexical answer/lemma nonliteral matches as inflected forms. Selected external reference checks: https://grammis.ids-mannheim.de/systematische-grammatik/210 ; https://grammis.ids-mannheim.de/vggf/2262?termini=term ; https://grammis.ids-mannheim.de/praepositionen/299304 ; https://www.duden.de/sprachwissen/fuer-lernende/wortarten-pr%C3%A4positionen .
- 8 exercises refined (50, 51, 151, 516, 646, 808, 833, 882), including sense alignment for Spritze and Störung, and alternative case notes for trotz, während, wegen and laut. Data commit: 6275a789bc72e0229207958309f80705ff1c08a1.
- Structural checks passed; no exact ID/prompt duplicates, no ID/order changes. CEFR reflects catalog evidence, not independent CEFR certification of entire sentence difficulty. Full fresh external dictionary/page-by-page audit has not been performed. Technical/browser regression still pending; no production deployment.
