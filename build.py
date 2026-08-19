#!/usr/bin/env python3
"""Собирает data/course.json из юнитов, чистит дубли, проверяет качество."""
import json, re, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).parent
DATA = ROOT / "data"

ORDER = [
    "saludos", "supervivencia", "numeros", "preguntas",
    "restaurante", "comida", "restaurante-oido",
    "tienda", "cantidades", "ciudad", "tiempo", "hotel",
    "verbos", "construcciones", "adjetivos", "gente", "problemas", "peru",
]

SUBTITLES = {
    "saludos": "Первый час в стране: как поздороваться и не обидеть",
    "supervivencia": "Десяток фраз, которые вытащат из любой ситуации",
    "numeros": "Считать, слышать цены и не переплачивать",
    "preguntas": "Спрашивать самому и понимать, о чём спросили вас",
    "restaurante": "Сесть, заказать, уточнить, попросить счёт",
    "comida": "Что написано в меню и что вы хотите съесть",
    "restaurante-oido": "Только на понимание: реплики официанта и кассира",
    "tienda": "Магазин, рынок, цена, размер, торг",
    "cantidades": "Много, мало, ещё, половина, порция",
    "ciudad": "Дорога, такси, автобус, где здесь туалет",
    "tiempo": "Часы, дни, даты, «во сколько открывается»",
    "hotel": "Заселение, номер, горячая вода, вайфай",
    "verbos": "Ser, estar, tener, ir, querer, poder — в готовых формах",
    "construcciones": "Каркас речи: me gusta, ¿me puede…?, voy a…",
    "adjetivos": "Описать вещь, место и своё состояние",
    "gente": "Рассказать о себе и поддержать короткий разговор",
    "problemas": "Аптека, врач, кража, «не работает»",
    "peru": "Местные слова, высота, билеты, деньги",
}

# Слова и формы, которых в перуанском курсе быть не должно
BANNED = {
    r"\bvale\b": "испанское vale → bueno / está bien",
    r"\bzumo\b": "zumo → jugo",
    r"\bmóvil\b": "móvil → celular",
    r"\bpatata": "patata → papa",
    r"\baguacate\b": "aguacate → palta",
    r"\bcoger\b": "coger → tomar",
    r"\bordenador\b": "ordenador → computadora",
    r"\bvosotros\b": "форма vosotros",
    r"\b(tenéis|sois|estáis|queréis|podéis|habláis|vais|hacéis)\b": "форма vosotros",
}

MIN_VOCAB = 5


def nrm(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = re.sub(r"[¿?¡!.,;:()\"'«»]", "", s)
    return re.sub(r"\s+", " ", s).strip()


def main() -> int:
    units, problems, seen_words, seen_phrases = [], [], {}, {}
    for uid in ORDER:
        path = DATA / f"{uid}.json"
        if not path.exists():
            problems.append(f"НЕТ ФАЙЛА: {path.name}")
            continue
        u = json.loads(path.read_text(encoding="utf-8"))
        u["id"] = uid
        u.setdefault("subtitle", "")
        if SUBTITLES.get(uid):
            u["subtitle"] = SUBTITLES[uid]
        for l in u["lessons"]:
            for field, store in (("vocab", seen_words), ("phrases", seen_phrases)):
                kept = []
                for it in l.get(field, []):
                    es, ru = it.get("es", "").strip(), it.get("ru", "").strip()
                    if not es or not ru:
                        problems.append(f"{uid}/{l['id']}: пустая запись")
                        continue
                    k = nrm(es)
                    if k in store:
                        continue
                    store[k] = f"{uid}/{l['id']}"
                    for pat, msg in BANNED.items():
                        if re.search(pat, " " + es.lower() + " "):
                            problems.append(f"{uid}/{l['id']}: «{es}» — {msg}")
                    kept.append(it)
                l[field] = kept
            nv, np_ = len(l.get("vocab", [])), len(l.get("phrases", []))
            if nv < MIN_VOCAB:
                problems.append(f"{uid}/{l['id']}: после чистки дублей слов осталось {nv} (фраз {np_})")
            if np_ < 4:
                problems.append(f"{uid}/{l['id']}: мало фраз ({np_})")
        units.append(u)

    course = {"version": 1, "language": "es-ES", "units": units}
    (DATA / "course.json").write_text(
        json.dumps(course, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )

    n_lessons = sum(len(u["lessons"]) for u in units)
    print(f"юнитов: {len(units)}  уроков: {n_lessons}")
    print(f"уникальных слов: {len(seen_words)}  фраз: {len(seen_phrases)}")
    print(f"размер course.json: {(DATA / 'course.json').stat().st_size / 1024:.0f} КБ")
    if problems:
        print(f"\nзамечания ({len(problems)}):")
        for p in problems:
            print(" -", p)
    return 0


if __name__ == "__main__":
    sys.exit(main())
