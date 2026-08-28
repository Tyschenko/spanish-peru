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
    "numeros": "Считать, слышать цены в евро и не переплачивать",
    "preguntas": "Спрашивать самому и понимать, о чём спросили вас",
    "restaurante": "Бар и ресторан: заказать, уточнить, расплатиться",
    "comida": "Что написано в меню: тапас, menu del día, напитки",
    "restaurante-oido": "Только на понимание: реплики официанта и бармена",
    "tienda": "Магазин, касса, размер, примерочная",
    "cantidades": "Много, мало, ещё, порция, caña",
    "ciudad": "Дорога, метро, такси, где здесь туалет",
    "tiempo": "Часы, дни, даты и испанский распорядок дня",
    "hotel": "Заселение, номер, вайфай, просьбы",
    "verbos": "Ser, estar, tener, ir, querer — и формы vosotros на понимание",
    "construcciones": "Каркас речи: me gusta, ¿me pones…?, voy a…",
    "adjetivos": "Описать вещь, место и своё состояние",
    "gente": "Рассказать о себе и поддержать короткий разговор",
    "problemas": "Аптека, врач, кража, «не работает»",
    "peru": "Только отличия от испанского Испании",
}

BONUS_UNITS = {"peru"}

# Основной курс — кастильский. Латиноамериканские варианты допустимы только в блоке про Перу.
BANNED = {
    r"\bpapas?\b": "papa → patata (ЛА)",
    r"\bpaltas?\b": "palta → aguacate (ЛА)",
    r"\bjugos?\b": "jugo → zumo (ЛА)",
    r"\bcelulares?\b": "celular → móvil (ЛА)",
    r"\bpasajes?\b": "pasaje → billete (ЛА)",
    r"\bdepartamentos?\b": "departamento → piso (ЛА)",
    r"\bcomputadoras?\b": "computadora → ordenador (ЛА)",
    r"\bcarros?\b": "carro → coche (ЛА)",
    r"\bsoles?\b": "sol/soles → euro (ЛА)",
    r"(?<!billete )\bsencillo\b": "sencillo → suelto / cambio (ЛА)",
    r"\bvuelto\b": "vuelto → la vuelta / el cambio (ЛА)",
    r"\bahorita\b": "ahorita → ahora mismo (ЛА)",
    r"\b(chévere|bacán|chibolo)\b": "перуанский сленг",
    r"\b(ceviche|lomo saltado|ají de gallina|chicha morada|soroche)\b": "перуанская реалия",
    r"\bvos\b": "аргентинское vos",
}

# В блоке про Перу не должно быть форм и слов, которые там не говорят
BANNED_IN_BONUS = {
    r"\bvosotros\b": "vosotros в Перу не используют",
    r"\b(tenéis|sois|estáis|queréis|podéis|habláis|habéis|hacéis)\b": "форма vosotros в Перу",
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
                    checks = BANNED_IN_BONUS if uid in BONUS_UNITS else BANNED
                    hay = " " + re.sub(r"[^\w\sáéíóúñü]", " ", es.lower()) + " "
                    for pat, msg in checks.items():
                        if re.search(pat, hay):
                            problems.append(f"{uid}/{l['id']}: «{es}» — {msg}")
                    kept.append(it)
                l[field] = kept
            nv, np_ = len(l.get("vocab", [])), len(l.get("phrases", []))
            if nv < MIN_VOCAB:
                problems.append(f"{uid}/{l['id']}: после чистки дублей слов осталось {nv} (фраз {np_})")
            if np_ < 4:
                problems.append(f"{uid}/{l['id']}: мало фраз ({np_})")
        units.append(u)

    for u in units:
        u["bonus"] = u["id"] in BONUS_UNITS
    course = {"version": 2, "language": "es-ES", "units": units}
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
