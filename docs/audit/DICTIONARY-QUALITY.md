# Словарь и педагогическая проверка — контрольная точка 17
Объект: main 00ba891934159b52a87b308033959e4d21a04618. Украинский перевод вне объёма, никакие отсутствующие UK поля не учитываются как ошибки. Никакого расширения B1+/B2/C1, резерв не считается проверенным.

## Источники
A1 JSON: 832 строк; A2 JSON: 630; B1 исходные chunks: 3 659 (1 006 алиасов). Компактный резерв: 31 061, у всех translation_verified=false. Первичный data/integraticum_dictionary_cards_unverified.json восстановлен байт-в-байт: Git SHA 0052f912e87501ab6c8e4e72b41f0145c558a48a, 15 276 750 байт; сравнение структуры всех 31 061 строк с декодированными компактными файлами: равенство, 0 различий. Архив sense_alignment (Git-проверен) содержит 26 133 164 байта sense_records.jsonl, report.json исторически указывает 31 061 lexical_senses и 11 editorially aligned senses; это не текущая редакционная проверка. Второй оригинальный файл scripts/integraticum_dictionary_cards_unverified.json пока не извлечён (14 816 988 байт, SHA 25823ab567a9fb773bb65f1b59aac50bcdf27df8).
 
## Реальное объединение каталога (исходный загрузчик)
| Уровень | Видимых | reviewedLexeme=true | hasLearningCard=true | Явно blocked |
|---|---:|---:|---:|---:|
| A1 | 918 | 918 | 918 | 0 |
| A2 | 786 | 786 | 786 | 0 |
| B1 | 2080 | 2080 | 2080 | 0 |
| Резерв без подтверждённого CEFR | 30608 | 0 | 29518 | 1090 |
| Видимые итого | 34392 | 3784 | 33302 | 1090 |
Дополнительно 1 174 алиаса/дубликата: все проходят hasLearningCard, хотя не reviewedLexeme; суммарно 35 566 уникальных ID, 34 476 технически допустимы, 30 692 допустимы без reviewedLexeme. Это объём системного нарушения допуска, не количество неправильных переводов. Редакторские флаги не доказывают независимую проверку каждого значения.

## Матрица технического покрытия на каждой видимой A1–B1 карточке
Исполнен именно код main, загруженный из Git-верифицированных файлов. Node, реальные adaptLegacy/refreshCatalog и функции упражнений с подстановкой синтетического окружения, lang='ru', детерминированный random=0.51; не браузер. 3 784 проверки точного ответа своей карточки (все приняты), 3 784 проверки генерации вариантов прямого перевода, 64 328 вызовов 17 специализированных режимов, из них 16 339 вернули задания, 47 989 вернули null, 0 нарушений проверенного контракта/исключений. Null означает «не сгенерировано для данной карточки и seed», а не автоматически ошибка. Проверены ID/режим, точное совпадение эталонного ответа с options, уникальность options и принятие эталона; для matching проверен контракт pair, не целое групповое задание. 0 отказов НЕ значит 0 ошибок данных, все правильные варианты/seed/UI/аудио/реальные ученики не проверены.
 
| Режим | A1 | A2 | B1 |
|---|---:|---:|---:|
| Прямой перевод (4 варианта) |600|446|1742|
| Прямой перевод (fallback) |318|340|338|
| Артикль |366|317|839|
| Множественное число |304|263|622|
| Обратный перевод |594|486|1757|
| Формы глагола |169|133|327|
| Спряжение |36|25|68|
| Управление |1|3|21|
| Аудирование (генерация, не звук) |455|404|1299|
| Диктант (генерация, не звук) |814|729|1846|
| Matching-кандидат |681|629|1630|
| Синонимы |13|12|120|
| Антонимы |28|22|60|
| Словообразование |15|8|95|
| Контекстное слово |142|139|530|
| Контекстный предлог |13|16|118|
| Контекстный падеж |13|15|114|
| Контекстная форма |17|11|13|
| Вписать слово |2|2|3|
 
### Подтверждённые сбои ответов (AUD-009)
| Уровень / ID | de / forms | Ввод пользователя | Фактический результат |
|---|---|---|---|
| A2 dict_ca8c924901404bf30186 | Bild / das Bild · die Bilder | das Bild | ok=false, meaning. Объяснение считает «das Bild» значением «фотография», хотя это же существительное и правильная форма целевой карточки «картина; изображение». |
| A2 dict_e1adb38997e75ddb454a | Bad / das Bad · die Bäder | das Bad | ok=false, meaning; ошибочно противопоставляет «ванная комната» и «ванна (приём ванны)» при одинаковой немецкой форме. |
| A2 dict_3dc5a6d7ce6d8be32e4a | Luxemburger / der Luxemburger · die Luxemburger | der Luxemburger | ok=false, meaning; без артикля принято. |
| A2 dict_62580b4434f23e318ced | Stelle / die Stelle · die Stellen | die Stelle | ok=true only as alternative; без артикля также true. Артикль/мн.ч. не генерируются, хотя forms содержит их. |
Все 4: nounLearningForms возвращает null; прямой точный ответ без артикля принят. Этот тест демонстрирует недостаточность self-typing для подтверждения корректности. Ссылки на source lines и remedy — BUG-REGISTRY.md.

### Структурные отметки, требующие ручной проверки
- 34 пустых definition_de, 8 пустых forms у noun/verb/adj, 10 noun без начального артикля. Они пересекаются; 10 включают корректные названия праздников/языка. Не считать все метки доказанными ошибками.
- Не найдено пустых примеров DE/RU, Cyrillic в немецких определениях/примерах или явных placeholder '—', '-' и '?' в указанных полях. Это только формальная проверка.
- Доказательный список каждого ID с битовой маской режимов и отметкой **LINGUISTIC_PENDING** в evidence/coverage-A1.tsv, coverage-A2.tsv, coverage-B1.tsv. Маска: бит 0 article, 1 plural, 2 reverse_choice, 3 verb_forms, 4 conjugation, 5 verb_government, 6 listening, 7 dictation, 8 matching, 9 synonyms, 10 antonyms, 11 word_formation, 12 context_choice, 13 context_prep, 14 context_case, 15 context_form, 16 context_write. Бит 1 означает сгенерировано/прошёл ограниченный контракт; для всех строк exact self-typing также принят; не доказывает язык. Матрица не маркируется «лингвистически проверено».
 
## Следующая работа
Ручная сверка A1→A2→B1, включая отдельные значения, словосочетания, устойчивые фразы, примеры, грамматические формы, источники/CEFR, варианты ответа, маски и тематические наборы. Продолжить первичную ручную сверку A1 с карточки №161 (TSV line 162, goethe-46befd70a8c25451ecf0-2, bekommen), не повторять техническую сборку. Первые 160 осмотрены по основным полям без полного независимого подтверждения каждого значения/варианта/упражнения. 3 784 карточки остаются в полном языковом аудите, четыре A2 имеют специальное доказательство выше. 291 тематический набор и контекстный банк 1000 исходных строк требуют отдельной проверки; не считать исходные строки доступными упражнениями. Расследование исходников и UI продолжается отдельно.

## Первичная ручная сверка A1, карточки №1–160
Сверены отображаемые de, ru, forms, definition_de, example, example_ru; отмечено 160 строк из 918 в evidence/manual-A1.tsv. Все 160 ссылаются на A1_SD1_Wortliste_02.pdf в source_evidence; некоторые дополнительно на A2. Отдельно проверены официальные страницы 9–11 списка Goethe (https://www.goethe.de/pro/relaunch/prf/de/A1_SD1_Wortliste_02.pdf), в том числе запись ander- с употреблением в склонённой форме. Это выборочная проверка первоисточника, не исчерпывающая независимая проверка всех 160; варианты usageVariants, альтернативные переводы и полная генерация ещё открыты. Статусы PRIMARY_FIELDS_INSPECTED не означают допуск.
 
В ходе прохода обнаружена системная ошибка AUD-014. На всех семи записях с финальным дефисом был проверен ввод словоформы, фактически все семь отказали, пример точной словарной записи всегда принят. Шесть отказов подтверждены как проблемные в контексте инструкции написать слово/местоимение/выражение, седьмой (Lieblings-) — отдельная педагогическая классификация, не ошибка перевода целого Lieblingsbuch.
 
| ID | Карточка | Словоформа | Ошибка |
|---|---|---|---|
| goethe-0b191a931e3071bbd50b-1 | A1 ander- | andere | spelling partial |
| b1-letzt-final | A1 letzt- | letzter | meaning |
| b1-was-fuer-ein | A1 was für ein- | was für einen | spelling partial |
| b1-letzt-previous | A2 letzt- | letzte | spelling partial |
| b1-inner-adjective | B1 inner- | innere | spelling partial |
| b1-link-left-adjective | B1 link- | linke | spelling partial |
| b1-lieblings-prefix | A1 Lieblings- | Lieblingsbuch | meaning (кандидат инструкции, не считать слово эквивалентом основы) |

Независимые источники для подтверждённых форм и артиклей: 
- Goethe A1 Wortliste: https://www.goethe.de/pro/relaunch/prf/de/A1_SD1_Wortliste_02.pdf (p.9, ander-).
- Duden: https://www.duden.de/rechtschreibung/innere_innen_drin ; https://www.duden.de/rechtschreibung/linke ; https://www.duden.de/rechtschreibung/letzte .
- Duden для AUD-009: https://www.duden.de/rechtschreibung/Bild ; https://www.duden.de/rechtschreibung/Bad ; https://www.duden.de/rechtschreibung/Luxemburger_Einwohner .
 
Пример ограничения качества, не доказанный дефект: у das Angebot определение использует это же слово, что затрудняет объяснение на A1; проверить впоследствии все определители на тавтологии. Не суммировать с подтверждёнными отказами.

## Дополнение 05
- Первичный ручной просмотр карточек A1 №1–260 в порядке coverage-A1.tsv: 260/918. В этой точке проверены ещё №161–260 (de/ru/forms/DE definition/DE+RU example). Не означает независимую сверку каждого значения; ни один уровень не закрыт. Следующая A1 №261 ergebnis-result.
- AUD-017: 10 карточек-парадигм; тест 29 отдельных форм и 10 полных списков, исходный classifier и инструкции. evidence/comma-audit.json.
- Контекст: 1 000 строк (173 A1, 166 A2, 661 B1), по 5 режимов на каждую = 5 000 вызовов. 1 148 сгенерированных задания (811 choice, 147 prep, 142 case, 41 form, 7 write), 999 строк хотя бы с одним заданием, строка №162 намеренно отфильтрована. Ноль исключений/нарушений проверенного контракта/неожиданных альтернатив среди вариантов, ноль отсутствующих ID, CEFR mismatch, повторов id+prompt+correct или отсутствующих двуязычных объяснений. Первичный просмотр prompt+options №1–230; правила №1–150 просмотрены, полная независимая лингвистическая проверка должна продолжиться. Пословная матрица evidence/context-coverage.tsv, следующая строка 231.
- Тематические наборы: 291 (A1 75/A2 61/B1 155), 5 810 привязок; нет отсутствующих ID, данных чужого уровня, блокировки, алиаса или повтора внутри набора. Тематическая принадлежность по смыслу ещё не проверена. A2 b1-zahlung-payment отсутствует во всех наборах (AUD-018); матрица evidence/thematic-coverage.tsv.
- Архив: 31 061 raw records, 50 131 sense (50 120 unresolved, 11 editorially_aligned_example). AUD-019–021 показывают причины дефектов процесса, не число ошибочных текущих карточек. Числа и примеры instruction-level в evidence/pipeline-audit.json.

## Дополнение 06
- Primary A1 просмотрены №261–380; всего 380/918. Для прежней проблемы fehlen: a1-210-1 fehlen = отсутствовать; a1-210-2 Was fehlt Ihnen? = Что Вас беспокоит? — в текущем baseline две отдельные записи и согласованные примеры. Это не доказательство, что аналогичные случаи отсутствуют в других карточках.
- Context primary prompt/options №231–300, всего 300/1000, следующий №301. №261 B1 roh — неоднозначные дистракторы, подтверждено ошибочное отклонение потенциально допустимого ответа (AUD-026).
- При публикации проверенной лексики в набор преподавателя теряется структура карточек, статусы и ID (AUD-023); tested die Wohnung, der Erwachsene / die Erwachsene, sich freuen. Не путать “reviewed” original с unverified course copy. Все 17 специализированных режимов возвращают null для каждой из этих копий; 16 суммарно доступных режимов оригиналов при seed .51.

## Дополнение 07
- Первичный просмотр A1 №381–450, всего 450/918; №451 a1-303-1 далее. Контекстный первичный просмотр №301–350, всего 350/1000.
- AUD-027: разделение омонимов на уровне словаря не защищает от ошибки импорта пользовательского набора. На трёх реальных омонимах проверено, что введённые пользовательские значения подменяются, хотя правильные значения уже есть отдельными карточками.

## Дополнение 08
- Primary fields A1 918/918; A2 140/786; B1 сплошной первичный ещё не начат. Контекст: 500 prompts/options, 400 rules. Источники/смысл/CEFR/режимы в полном объёме не аттестованы; PENDING в по-ID реестре.
- AUD-029: 3 нормативных альтернативы отвергаются; AUD-030: метазапись шаблонов принимается буквально; AUD-032 кандидат Deutsch без артикля при явном требовании артикля; AUD-034: sich beschweren, sich bedanken отвергаются, неполные инфинитивы принимаются. Доказательства по каждому ответу: evidence/variants-audit.json.
- AUD-031: 7 подтверждённых групп аналогичного значения, 15 ID. При сравнении нормализованного немецкого и пересечения RU по сегментам, отделённым точкой с запятой, получено 72 пар-кандидатов, 7 групп подтверждены вручную внутри этого списка; это НЕ количество дублей. Перечень evidence/duplicate-candidates.tsv; сохранить полисемию, уровни сверять независимо, перенос прогресса обязателен.
- Не считать отсутствующие forms у предлогов wegen, neben, hinter, außer ошибкой: правило есть в grammar_hint. Ни одного изменения карточек.

## Дополнение 09
- A2 490/786 primary, context prompts/options 780/1000, rules and explanations 550/1000. Сверка источников PENDING.
- 999 пар-кандидатов с общим complete exerciseGloss RU segment и POS при разных DE строках, 11 вручную подтверждённых разных записанных значений, 22 ложных принятия (AUD-035). Доказательства — overlap-summary.json, overlap-candidates-*.tsv; прочие 988 не аттестованы.
- 10 строк gloss изменены, среди них потеря значимых уточнений обращения, рода, падежа и выражений; 4 записи с корректными вариантами множественного числа не получают plural из-за представления артикля (AUD-036/037).
- hart: пример другого значения (AUD-038). Три объяснения обозначают нормативные формы как «неправильные» (AUD-039).
- AUD-029 расширен: Club, Crème, Schi; AUD-034: sich erinnern, sich eintragen. Источники Duden для альтернатив: Klub, Creme, Ski, и деклинация Creme (URL в реестре). Никакого изменения карточек.

## Дополнение 10
- Первично A1 918/918, A2 786/786, B1 100/2080. 1 000/1 000 context prompts/options, 600/1 000 rules/explanations. Это НЕ независимая проверка нормативности всех полей и источников.
- AUD-040: 3 карточки местоимений, 7 отвергнутых форм из собственных форм без точного задания. AUD-041: Es geht so. — собственный пример отвергается.
- AUD-042: 16 явных записей с метазнаками/основами генерируют диктант; выделены из 58 совпадений широкого фильтра. 4 fixtures классификации. Фактическое воспроизведение речи не проверено.
- AUD-035: 15 пар разных записанных смыслов, 30 направлений; 984 кандидата. Первичный просмотр первых 80 пар не равен сертификации. AUD-030/034 расширены.

## Дополнение 11
- Первично A1 918/918, A2 786/786, B1 400/2080; все 1000 context prompts/options и rules/explanations осмотрены. Не независимая аттестация.
- 23 пары с несовпадающими записанными смыслами, 46 принятых направлений; 976 кандидатов, просмотрены позиции 1–160 (AUD-035).
- Проверены все 105 combined two-gender noun records: все 210 отдельных форм приняты, article/plural не генерируются. Это покрытие режима, не ошибка при оценке; 4 других объединённых альтернативных headwords аналогично (AUD-044). 
- 7 context_write: отклонены gesenkt/verringert и verlässliche при семантически широком условии (AUD-043). Другие альтернативы не считать автоматически правильными.
- Нормативный вариант bekanntgeben отклонён (AUD-029); Coiffeur/Coiffeuse — Friseur/Friseurin (AUD-046); Denkmal (примечание к формам) и e-card (нижний регистр) пропуск plural (AUD-037).
- Context 928: radfahren в реально сгенерированном дистракторе и пояснениях, Duden подтверждает Rad fahren (AUD-045); 989: объяснение Akkusativ с ложной причинностью (AUD-039). 

## Дополнение 12
- Первичный просмотр A1 918/918, A2 786/786, B1 800/2080; 2504/3784; контексты 1000/1000 первично. Независимая сертификация остаётся pending.
- 35 пар разных записанных смыслов; 70 взаимных принятия без достаточного разграничения, 964 кандидата; overlap позиции 1–240 (AUD-035).
- Verb forms: полный пул 910; 171 ни одного варианта, 110 частично, 629 все допустимые времена. Queue fixture 110→2 при fixed random=.45 (AUD-047). Два подтверждённых homonym skips, 130 parsed non-simple skips — кандидаты покрытия (AUD-048). Conjugation 129/910; 84 weak-looking кандидата, конкретные примеры abonnieren/akzeptieren/dienen/erledigen (AUD-049).
- Орфография/варианты: nicht in Frage kommen (029), Gerne geschehen! (050), Friseur/Coiffeur, Gehsteig/Gehweg/Trottoir, Geldautomat/Bancomat/Bankomat (046); Gott кандидат (032).
- Fleck и Forum не генерируют plural из-за формата (037); расхождение Forum и дополнительный кандидат Fleck требуют редакционной сверки (051). Источники, точные ответы и ограничения в BUG-REGISTRY и evidence.

## Дополнение 13
- Первично: A1 918/918, A2 786/786, B1 1200/2080 = 2904/3784. Контекст 1000/1000 первичный. Independent Goethe A1 headword/page 12/918, у 9 noun headwords plural indications совпали, Küche plural отсутствует в выбранной статье, два глагола — headword only. Не полная аттестация; evidence/independent-A1-headwords.tsv.
- Overlap позиции 1–320, 51 distinct recorded sense pair, 102 directional acceptances, 948 candidates (AUD-035).
- Government 25/910 generates; 196 explicit Unicode-aware prep+case, 171 skipped candidates (not all true valency); 27 конкретных пропусков + 3 controls. 20 explicit über records, native regex 0. AUD-052.
- Conjugation 129 eligible / 645 person questions: all passed source-target contract, not independent linguistic certification. 
- Plural die Nummer (A2) actual correct answer in question is singular; die Nummern hidden, accepted only in unused set. AUD-054. die Tropfen medicine falsely assigned singular article die; AUD-053. Jeans valid control. Eight additional template/annotation plural skips AUD-037 (16 total examples).
- Orthographic variants vor kurzem, seit kurzem, kennen lernen, nützen (own note, Duden meaning-specific preference) rejected, AUD-029. Expanded metatemplate coverage AUD-030; Austrian Schularbeit rejected on unqualified Klassenarbeit prompt AUD-046. Other regional controls accepted. See registry and examples.

## Дополнение 14
- A1–B1 3784/3784 первично осмотрены; все manual-*.tsv полный пословный список; все full linguistic status PENDING. Goethe headword/page №1–30: 29 точных + 1 фраза в примере.
- Overlap 1–400, 74 пары различных записанных смыслов, 148 принятых направлений, 925 кандидатов. Новое пересечение Sport machen / treiben (A1) / Sport treiben (B1), не автоматическое удаление.
- 8 B1 verb fields with variants/notes fail every tense; 23/24 slots pass on isolated control with one recorded variant (AUD-055), 6 further noun-format misses (AUD-037), 5 concrete template fixtures (AUD-030).
- Primary fields flags AUD-013 include wert sein, auf jemanden / etwas zählen, Zeug, es zieht; missing forms/definition are structural candidates, not all are linguistic errors.

## Дополнение 15
- Goethe A1 positions 1–75: 72 exact headword/page + 3 phrase/form in source example (ein bisschen, alle, alles); no CEFR certification of unverified senses.
- Independent recorded fields A1 1–12: Duden and PONS, original examples and notes evaluated manually; 8 same-sense usage variants examined along with primary fields. Separate independent-A1-fields.tsv; no exercise certification. c2 Schrank/Kasten actual rejected even though its own note and Duden confirm the regional sense.
- Overlap positions 1–480, 96 distinct recorded sense pairs / 192 directions / 903 remaining candidates.
- Search misses actual listed inflections in 9 fixtures, not missing from data. 180 current filter parity checks pass.

## Дополнение 16
- Goethe pages A1 76–155, accumulated 144 exact headword/page and 11 form/phrase evidence (optional notation or example). Position 128 sich ausziehen: optional marker, printed example transitive, independent sense pending.
- Independent recorded fields A1 13–22: ten additional card entries, 14 total usage variants. Two Bank homonyms independently verified; source links, restricted sense and example checks in independent-A1-fields.tsv. Opa uses PONS indexed entry; Moment reverse PONS; A2 degree source of bisschen pending. Exercise certification not done.
- Overlap 481–560: 23 additional pairs of recorded distinct senses, 119 total, 238 directions, 880 candidates.

## Дополнение 17
- Goethe positions 156–255, accumulated 231 exact page/headword, 23 form/phrase/notation, one related-form-only gut-recovery (page 11 besser); directional Akk an source page 9 only spatial Dativ/temporal examples, exact sense pending. No full CEFR certification.
- Independent recorded fields 23–35 (35 cumulative, 22 same-sense usage variants); Billett verified by Duden yet rejected in travel-ticket despite own note, AUD-046; Swiss Straße/Strasse control passes.
- Overlap 561–640: 39 additional distinct recorded pairs; 158 total, 316 directions, 841 candidates.

## Дополнение 18
- Goethe A1 256–395, 343 exact; 52 form/phrase/related/partial (4 related-only, 1 partial compound headword). Positions 284,331,343 only related form; 264 masculine only, female label not explicitly printed. Printed page and line ledger; not full independent CEFR/sense confirmation.
- Independent recorded fields A1 36–43, cumulative 43 (25 usage variants). Swiss teaching material confirms alternative krank forms, classroom status separate from classifier.
- Overlap 641–720: 36 additional distinct recorded pairs; 194 total, 388 directions, 805 candidates.
