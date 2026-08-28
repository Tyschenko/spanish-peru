# Перевод курса на кастильскую норму (español de España)

Курс становится **испанским из Испании**. Перуанские отличия не выбрасываются, а уезжают
в последний юнит `peru.json` — отдельный блок «Если едете в Перу».

Формат файлов, размеры уроков и правила качества — прежние, см. `CONTENT_SPEC.md`.
Меняются только норма языка и регистр общения.

## 1. Лексика: заменить на пиренейские варианты

| Было (Латинская Америка) | Стало (Испания)                     |
| ------------------------ | ----------------------------------- |
| la papa                  | la patata                           |
| la palta                 | el aguacate                         |
| el jugo                  | el zumo                             |
| el celular               | el móvil                            |
| el pasaje                | el billete                          |
| el departamento          | el piso                             |
| la computadora           | el ordenador                        |
| el carro                 | el coche                            |
| la plata (деньги)        | el dinero (разг. la pasta)          |
| el sencillo / el vuelto  | el cambio / la vuelta / suelto      |
| el sol, los soles        | el euro, los euros                  |
| el jugo de naranja       | el zumo de naranja                  |
| tomar el taxi/bus        | coger el taxi/el metro (в Испании нормально и очень частотно) |
| ¿Me da…?                 | ¿Me pones…? / ¿Me pone…? (в баре)   |
| está bien / bueno        | vale (главное слово-подтверждение)  |
| ahorita                  | ahora mismo / enseguida             |
| el baño (в заведении)    | el baño / el servicio, los servicios |
| rico (о еде)             | rico / bueno / buenísimo            |
| chévere, bacán, chibolo, causa/pata | убрать совсем (уедут в перуанский блок) |
| la chicha morada, el ceviche, el lomo saltado, el ají de gallina, el soroche, el mate de coca | убрать из основных юнитов |

Числа и цены — в **евро и céntimos** (`son doce con cincuenta`, `dos euros treinta`).

## 2. Регистр: tú по умолчанию, usted для официального

В Испании к незнакомому человеку в баре, магазине и на улице обращаются на **tú**.
`usted` остаётся для пожилых людей, врачей, полиции, отелей и официальных ситуаций.

- Давать **обе формы** в ключевых просьбах: `¿Me pones un café?` (tú) и `¿Me pone un café?` (usted).
- Просьбы через `¿Puedes…?` / `¿Puede…?`, `¿Tienes…?` / `¿Tiene…?`.
- В `note` объяснять выбор одной фразой: «в Испании в баре нормально сразу на tú».

## 3. Vosotros — обязательно

Форма `vosotros` в Испании звучит постоянно, особенно в обращении к вам с компанией:
`¿Cuántos sois?`, `¿Qué queréis tomar?`, `¿Habéis terminado?`, `¿Tenéis reserva?`, `Sentaos aquí`.

- В юните `verbos` добавить/переработать урок про формы `vosotros` — **прежде всего на понимание**.
- В `restaurante-oido`, `tienda`, `hotel` реплики персонала переписать в `vosotros`/`tú`
  там, где так и говорят.

## 4. Что ещё добавить, потому что это Испания

- Барная культура: `una caña`, `un vino tinto`, `una tapa`, `el menú del día`,
  `el primero / el segundo / el postre`, `¿Qué te pongo?`, `Aquí tienes`, `¿Va todo bien?`,
  `¿Cobras/Cobra, por favor?`, `Un cortado`, `Un café con leche`, `agua del grifo`.
- Слова-связки живой речи: `vale`, `venga`, `dime`, `claro`, `hombre`, `pues`, `es que…`, `en serio`.
- Произношение: в `note` одного из первых уроков — `c` перед `e/i` и `z` читаются как
  английское «th» (`gracias` ≈ «грасиас» с межзубным с, `cerveza` ≈ «сербеса»),
  а `s` никогда не проглатывается, как в Латинской Америке.

## 5. Чего по-прежнему не делаем

- Не берём мексиканизмы и аргентинизмы (`vos`, `che`, `¿mande?`).
- Не учим нишевую лексику и то, что написано на билете (см. `CONTENT_SPEC.md`).
- Не дублируем слова: слово вводится один раз за курс.
