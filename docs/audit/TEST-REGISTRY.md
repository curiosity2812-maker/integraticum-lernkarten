# Реестр проверок — контрольная точка 03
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
 
Воспроизводимые фрагменты и матрицы находятся в evidence. Не менялись тесты приложения в текущем сеансе. Предыдущие кандидаты изменений остаются в истории audit branch, но не являются объектом проверки и не включены в main. 
