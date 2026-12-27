# Реестр проверок — контрольная точка 17
Исходный main 00ba891934159b52a87b308033959e4d21a04618. Все проверки локальные, синтетические, если прямо не указано иное. Никаких изменений исходника, базы или сайта в этой точке.
 
| Проверка | Результат | Ограничение |
|---|---|---|
| Восемь существующих Node suites (предыдущая точка) | PASS: spaced-review, review-diagnostics, review-history, swiss-orthography, learning-engine-integration, learning-audio-matching, learning-lexical-relations, learning-quality (92 967 assertions + legacy) | Предыдущий isolated main, не полный лингвистический/браузерный аудит. |
| Допуск резерва | FAIL baseline; полная сборка 30 692 неподтверждённых eligible ID (AUD-004) | Кандидат прошлой ветки passed на isolated tests, не устранено в main. |
| Матрица генераторов | 64 328 вызовов 17 режимов, 16 339 generated, 0 выявленных нарушений контракта; 3 784 self-typing passed, 3 784 прямых distractor checks | Один seed .51, RU, ограниченный контракт, не педагогическая корректность, не UI/звук. |
| Корректный артикль A2 | FAIL для Bild, Bad, Luxemburger; Stelle неполный допуск режимов (AUD-009) | Исходный классификатор, действительный словарь, синтетический ввод. |
| Workspace malformed conflict | FAIL: SyntaxError на '{broken' (AUD-006) | Исходный workspaceResolve; emulator отсутствует, не проверено реальное соединение. |
| Offline retry >2000 | FAIL: attempted 2501, localHistory 2000, localSeen 2501, retried 2000, missing 501, firstRetried e502 (AUD-008) | Исходные nextQuestion/reviewRecord/syncProgress; моделируется отсутствие всех подтверждений и перезапуск, не утверждение о реальном пользовательском инциденте. |
| Правила Firestore | Прочитаны все 272 строки; найдены AUD-002/006/010/011, проверены исходные тестовые сценарии | Эмулятор и фактические deployed rules пока не проверены. |
| Публичный сайт (предыдущая точка) | PASS загрузка главной и поиск словаря, совпадение числа видимых карточек и двух отпечатков inline scripts (689320/af64b06, 78174/6adb2534) | Анонимный браузер, без учетных записей. Не удостоверяет версию deployed rules/CSS/всех данных. |
| Реальные браузерные изолированные тесты | BLOCKED: Chromium wrapper отсутствующий путь /usr/lib/chromium/chromium, Playwright TargetClosedError | Firebase dependencies/emulator недоступны. Не считать выполненными. |
| Firebase backup/restore, real stage3 isolated role/browser/multi-device | NOT RUN | Определить существующий тестовый контур и доступы; не писать в production. |
 
Дополнительно в точке 04:
- AUD-014: 7 проверок основ/шаблонов, 6 неверных оценок в данном типе задания, 1 кандидат на перегруппировку упражнения; все 7 точных строк с дефисом приняты.
- AUD-015: исходный wordView, парсинг HTML, локальный контрольный вызов в функции обработчика; marker=1. Фактический браузер и production не затронуты.
- AUD-016: исходный importData/workspaceCapture, синтетические записи; cloudQueue contains 2 tombstones, отправки не было.
- Первичный ручной просмотр основных полей 160 A1, выборочное сопоставление Goethe; независимый лингвистический проход и авторизация тестового контура ещё не завершены.

Воспроизводимые фрагменты и матрицы находятся в evidence. Не менялись тесты приложения в текущем сеансе. Предыдущие кандидаты изменений остаются в истории audit branch, но не являются объектом проверки и не включены в main. 

## Дополнение 05 — CI по историческим прогонам и новые тесты
- История Actions: 519 runs в ответе API; последние три прогона audit branch FAIL (52028229027, 52026880118, 52023632538). Подробно изучен [run 52028229027 / job 160868165469](https://github.com/curiosity2812-maker/integraticum-lernkarten/actions/runs/52028229027/job/160868165469), checkpoint04 commit b5e74e9... (ветка содержит прежние candidate changes, не main). JavaScript suite PASS, Firestore rules PASS, simulated load 10/25/50 students (210/525/1050 answers; zero failures; second device/workspace/activity confirmations) PASS, browser installation PASS. SHA файлов firestore.rules 93d5e15a9ff5f05b41e129283beb0254a7811dcb, tests/firestore-rules.mjs 2f1088dafeb89a68927072305ce4770b7ab6fc1f, tests/firebase-load.mjs d0e4ff5c7281b5dfb227b7934d981e3600bc9f20 идентичны main. Это уточняет прежний статус: существующий suite тех же правил успешно проходил в удалённом эмуляторе; дополнительные edge cases и deployed rules не подтверждены.
- Browser FAIL: 3 !== 4 на tests/browser.mjs:167. Предыдущая часть включала загрузку полного каталога и открытие daily plan. Main функция dailyPlanCard локально: при review=[] / dueTotal=0 имеет 3 data-daily-step, при непустом 4. Тест не дошёл до всех последующих режимов.
- Performance FAIL: сравнение contentHash с историческим 65d16a2dac22e6e1781cfdc0756afb538f8b9de9 (tests/performance-comparison.mjs:104). Нельзя считать это измерением производительности или доказательством потери данных; необходима локализация изменившегося содержимого.
- Изолированный main: 10 полных списков форм vs 29 отдельных ответов (AUD-017); 5 000 контекстных вызовов; тематическая матрица 291/5 810; архивная и синтетическая проверка AUD-019–021 (те же source SHA). Ни одного изменения кода приложения, исходных данных, правил, CI или сайта.
- API connector не предоставляет dispatch workflow. Существующий manual workflow_dispatch предусмотрен, но новый CI прогон main не запущен.

## Дополнение 06
- Course roundtrip, исходные publishSet/learningWords + исходный classifier/generator (заглушка addDoc): FAIL сохранения педагогических метаданных, 9+1+6 generated modes → 0+0+0, der Erwachsene true→false. evidence/course-audit.json. Ни обращения к production, ни публикации.
- Client membership state: при синтетическом удалении membership без изменения заявки reloads=0, refreshes=0, локальный клиент продолжает считать ранее загруженный набор видимым. Не означает возможность нового чтения на сервере. Calendar notices: обе группы (1,2) видимы в модели обычного участника. evidence/course-state-audit.json.
- Context row 261: roh accepted, gebraten/gebacken rejected исходной validateLexicalAnswer; альтернативы возможны в данном контексте, так что shape PASS не гарантирует корректность задачи.
- Продолжен primary A1 №261–380; context rows №231–300; весь хвост index.html:8080–8716 статически изучен.

## Дополнение 07
- Bulk preview→commit: die Bank/Schloss/Gericht с корректным русским вводом получают неверный sense ID, уведомление об успешном добавлении; 301 rows→300 без явного предупреждения. Source functions, fake data sets, actual catalogue. FAIL (AUD-027).
- Delete word→syncProgress: local cards/history/records 0/0/0 после подтверждения, следующий synthetic server snapshot restores 0/1/1. FAIL (AUD-028).
- Primary A1 450/918, context prompt/options 350/1000; independent linguistic audit incomplete.

## Дополнение 08
- Three-seed original generators: 192 984 calls / 49 208 produced across 3 784 reviewed IDs, 17 modes, 3 seeds. 11 352 calls to translation distractors; 7 593 matching groups (7 698 target occurrences, 1 122 fallback, 7 488 extra pairs), 0 errors against tested shape/target contracts. No audio/browser semantics verified. Evidence: multiseed-summary.json, multiseed-{A1,A2,B1}.tsv (0–3 emitted counts per mode), multiseed-audit.mjs.txt.
- Classifier actual source: FAIL valid alternative spellings (AUD-029), template presentation (AUD-030), reflexive headword (AUD-034), candidate design (AUD-032). Each tested answer/result in variants-audit.json; script variants-audit.mjs.txt.
- Resume saved session: PASS control both available, FAIL remaining valid queue when one former ID unavailable, AUD-033. Stubbed word lookup / navigation; no production data.
- Primary visual review of fields A1 918, A2 140, prompts/options 500 and rules 400 context rows complete for these positions only. No claim of independent source validation.

## Дополнение 09
- Source classifier directed pair scan (3 784 reviewed cards, same part and exact normalized displayed RU segment, distinct DE): 999 pairs, 1 998 evaluations, 1 997 accepted, 998 pair results both true; 11 confirmed distinct meanings, 22 false-positive directions. Other pairs are candidates, not failures. Original function called isolated; no production. evidence/overlap-summary.json, overlap-candidates-*.tsv, overlap-audit.mjs.txt.
- Source exerciseGloss scan 3 784, 10 changed strings; generated reverse_choice and matching fixtures with exact altered prompts (AUD-036); nounLearningForms/lexicalQuestion actual source on 21 candidate records, 4 definite format-driven skips (AUD-037), Quiz control. evidence/gloss-audit.json, gloss-audit.mjs.txt.
- Source classifier new 3 orthographic alternatives, 2 reflexive variants, rejected as spelling or meaning; correct baseline headword accepted. Context_form feedback source rows 418,423,425 contains misleading RU explanation. Evidence context-explanation-audit.json.
- A2 primary through row 490, context through 780, rule/explanation through 550. Independent linguistic review incomplete.

## Дополнение 10
- Exact source lexicalQuestion('dictation',w,pool,'ru',()=>.51) on all 3784 reviewed IDs satisfying broad template regex; 58 admitted, 16 explicit symbols/end-stems. Call source classifyDictation on 4 generated fixtures, 10 inputs: literal metadata/partial templates accepted, concrete realizations rejected; no browser audio test. Evidence template-audit.json and script.
- Source classifyVocabularyAnswer: 11 fixtures including controls, 7 forms on 3 pronoun records rejected; Es geht so. rejected, own example; sich streiten rejected; concrete etwas Interessantes / etwas Gutes rejected while literal template accepted. Not every tested variant is necessarily an error. 
- Overlap source results: 4 additional confirmed distinct recorded meanings; 15 in total (30 directions), 984 candidates. Primary screening positions 1–80. 
- Primary A2 through 786, B1 through 100, context prompt/options through 1000, rules/explanations through 600.

## Дополнение 11
- Source scan 3784 reviewed records: 105 noun cards match two explicit gender forms; 210 separate responses all accepted, 105 combined inputs also tested (see per-ID results). 0 article, 0 plural; 84 of 105 have syntactically clean plural strings. Explicit-plural narrow filter returned 90 skips (84 of those gender cards, 6 other records; no claim all constitute bugs). Actual nounLearningForms and lexicalQuestion calls. evidence/gender-audit-1..3.json, explicit-plural-skips-audit.json.
- Source checkContextWrite executed with synthetic session/render stub on all seven generated context_write rows: all 7 canonical accepted, 3 clearly valid alternative responses rejected on rows 60–61. Other alternatives kept as tested candidates; Appartement is an invalid-gender control. Evidence context-and-form-audit.json, gender-context-audit.mjs.txt.
- Source classifier tested bekanntgeben (rejected spelling), Friseur/Friseurin (rejected meaning), canonical forms accepted; nounLearningForms/parser skips Denkmal and e-card; controls Ausdruck and Briefkasten correctly generate sense-specific or multi-plural options. 
- Context source + prior generated results #928 and #989 stored in context-explanation-audit.json. All 1000 primary prompt/options and rules/explanations reviewed. B1 through 400. 
- Overlap positions 81–160 screened; 8 confirmed additional pairs / 16 directed acceptances; total 23 pairs, 46 acceptances, 976 candidates. No production changes.

## Дополнение 12
- All 910 reviewed verb IDs: each currently allowed tense exercised independently via fixed RNG; source lexicalQuestion('conjugation'), governedCases, verbLearningForms. A1 187 (169 any/all), A2 169 (135 any,133 all), B1 554 (435 any,327 all); 739 any,629 all,171 zero. Per-card ledger. 110 partial (2 A2,108 B1) all admitted under RNG=0; individual queue per allowable tense and full batch fixtures RNG 0/.45/.8 produced 110/2/108 retained, all recorded. Not production frequency.
- Homonym counterfactual: full pool vs same pool minus only sibling on sitzen/blitzen; positive controls erschrecken/brechen. No change to production or baseline. Inspect evidence/verb-coverage-summary.json.
- Conjugation 129 generated, 84 B1 skipped weak-looking candidates; 25 source governedCases entries (not necessarily all eligible). Additional classifier tests including regional forms, punctuation, named noun, plural parser/samples and negative controls in summary.
- Primary B1 through 800, overlap through 240; 35 recorded sense mismatches/70 directional acceptances, remaining 964 candidates. Independent source verification not credited; next A1 #1.

## Дополнение 13
- All 910 reviewed verb records: actual governedCases and lexicalQuestion; complete per-ID raw hint/regex/actual question in government-A1.tsv, government-A2.tsv, government-B1-1..3.tsv. Native prep+case regex matched 187 IDs (25 generated,162 omitted); Unicode-aware comparison matched 196 (25 generated,171 omitted), including 20 records whose explicit über + case native regex never recognizes. 27 named skips with examples and 3 positives + 3 synthetic parser controls. Not all skipped candidates valid valency; no production edits.
- All 129 generated regularConjugation IDs, each of 5 person slots: 645 questions actual correct matches generator target; not independent morphology certification. Per-question options/target in conjugation-person-ledger-1..3.tsv.
- All reviewed nouns checked for parsed plural containing displayed headword, 2 IDs. die Nummer false singular answer actual generated and validator accepts; normative correct plural absent from options; Jeans control correct syncretic plural. 21 narrow plural/singular format candidates actual article/plural; die Tropfen medical sense false singular instruction confirmed, others control/candidate. Target 14 plural examples and 20 classifier fixtures preserved. 
- B1 primary through 1200, overlap through 320 (+16 distinct recorded senses). Goethe A1 positions 1–12 official PDF printed pages verified; full lingo pending; evidence/independent-A1-headwords.tsv.

## Дополнение 14
- Actual source functions variant-mastery-audit.mjs.txt: 8 verb IDs x 3 tenses (all null), 23/24 normalized-copy controls generate; 5 template fixtures, 11 noun cases (one missing ID excluded from findings), 4 duplicate/overlap records. No actual dictionary changes.
- reviewRecord + masteryStats + statisticsModel + learningSetStatus: 4 synthetic immediate correct answers, stage stays 1, set done, mastered=1. progressAnalysis: spelling error followed by three correct choice; word drops from difficultWords. Neither actual accounts nor real data touched.
- Primary fields B1 through 2080 complete, overlap through 400. Goethe A1 through №30, full independent lingo pending.

## Дополнение 15
- Actual learningPool/learningCandidates/v6StartLearning; startSession boundary captured, no UI/browser or actual account; 291 thematic sets, all repeated selection identical at count=10; 245 not all reached. Library each A1/A2/B1 count=50, second call same 50, new control next. Per-ID TSV.
- Actual reviewRecord/dailyPlanModel/dailySplit/progressAnalysis: full and partial error, due−1h/due/due+1h; 4h and 12h due correctly set, plan omits repeats today when dueTotal=1. Historical actual diff bae83942 confirms manual review fallback.
- Actual dictionaryResults: 180 seeded filter/query parity checks vs independent direct linear predicate of current contract, 0 mismatches; 9 real inflected queries miss targets and 9 lemma controls pass. Query scope gap, may be requirement candidate.
- Actual classifier c2: Schrank correct, Kasten meaning error; independently supported regional counterpart at Duden cited by own hint. Source evidence in independent-A1-fields.tsv (12 core fields plus 8 usage variants), 75 Goethe headword/phrase/form rows.
- Actual GitHub five historical patches reviewed; record commit SHA and patch in evidence/history-review-audit.json. No full historical diff pass claimed. Browser binary still absent, no production account touched.

## Дополнение 16
- Actual workspaceResolve/syncWorkspace/workspaceCapture/persistLearning on synthetic snapshot: equal-index divergent retry discarded without copy; remote index 2 followed by stale active index 1 produces pending base 2, resolver selects 1. Mocked transport, no Firestore writes.
- Actual importData/homeLearningSummary: valid backup control; bad learningSessions and null history entry each reach save, then error notice. Synthetic deferred file read and account context switch: save invoked in B for backup initiated in A. Actual account/cloud integration still pending.
- Actual classifier/checkTyped/pauseSession/resumeLearning: valid die Wohnung shown correct, pause/resume resets feedback+answer before nextQuestion. Not committed history loss.
- Goethe 80 more page/headword checks, 10 more independent recorded fields; overlap 80 more pairs primary screened. All source files untouched.

## Дополнение 17
- Actual syncProgress/reviewRecord/statisticsModel/diagnostics: normal clock, future 30d, corrected clock, nonfinite synthetic date, partial replay local seen=2001; discrepancies reproduced; no real Firestore.
- Actual syncWorkspace with synthetic tombstone while active typing: current custom removed, next available, nextQuestion TypeError and no recorded history. Expanded AUD-033.
- Actual captureActivity/scheduleActivity fake transaction: same checkedAt prevents changed summary write but acknowledgment updated; snapshot timestamp visible, not claim live dashboard. dailyGoalProgress isolated vs dailySplit future same-day mismatch (no production call of former located).
- Actual classifier on travel-ticket: Billett rejected, own note/Duden confirm; Straße and Strasse both accepted; c18 umziehen movement vs reflexive clothing negative control.
- 100 additional A1 official source rows; 13 more independent recorded fields, 80 overlap pairs primary screened. Browser launch blocked by absent underlying binary despite shell wrapper: chromium --version returned exec /usr/lib/chromium/chromium not found. No production source/data changes.

## Дополнение 18
- Actual single-device workspace transaction race reproduced with in-memory adapter; false conflict copy and stale original.
- Actual personal set export/restore/editor round trip; note and example_ru losses, missing translation admitted, identity depends on catalogue index readiness; semantic card replacement retains history and schedule.
- Actual published guest browser A1 manual typing, correct die Wohnung check/pause/resume; no next/commit; duplicate instruction, answer/feedback gone. Default library counts and public Billett search checked. No auth, real cloud or real user data.
- 140 additional Goethe headword/page records, 8 independent recorded fields, 80 overlap pairs primary screened.
