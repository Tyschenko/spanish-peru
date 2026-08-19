import json
import re
from pathlib import Path

base = Path('/home/user/workspace/espanol-peru/data')
files = ['tienda.json', 'ciudad.json', 'hotel.json', 'peru.json']
report = {'files': {}, 'cross_file_duplicate_vocab': [], 'issues': []}
all_vocab = {}
for filename in files:
    path = base / filename
    data = json.load(path.open(encoding='utf-8'))
    lessons = data['lessons']
    vocab = [item['es'] for lesson in lessons for item in lesson['vocab']]
    phrases = [item['es'] for lesson in lessons for item in lesson['phrases']]
    file_issues = []
    if not 4 <= len(lessons) <= 6:
        file_issues.append('lesson count outside 4-6')
    if not 40 <= len(set(vocab)) <= 60:
        file_issues.append('unique vocab outside 40-60')
    for lesson in lessons:
        if not 8 <= len(lesson['vocab']) <= 12:
            file_issues.append(f"{lesson['id']}: vocab count {len(lesson['vocab'])}")
        if not 5 <= len(lesson['phrases']) <= 8:
            file_issues.append(f"{lesson['id']}: phrase count {len(lesson['phrases'])}")
        for phrase in lesson['phrases']:
            count = len(re.findall(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:-[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)?", phrase['es']))
            if not 3 <= count <= 9:
                file_issues.append(f"{lesson['id']}: phrase length {count}: {phrase['es']}")
    report['files'][filename] = {
        'id': data['id'],
        'lessons': len(lessons),
        'vocab_entries': len(vocab),
        'unique_vocab': len(set(vocab)),
        'phrase_entries': len(phrases),
        'issues': file_issues,
    }
    report['issues'].extend([f'{filename}: {x}' for x in file_issues])
    for term in set(vocab):
        all_vocab.setdefault(term.casefold(), []).append(filename)
report['cross_file_duplicate_vocab'] = [
    {'es': term, 'files': locs} for term, locs in sorted(all_vocab.items()) if len(locs) > 1
]
if report['cross_file_duplicate_vocab']:
    report['issues'].append('cross-file duplicate vocab found')
Path('/home/user/workspace/espanol-peru/content_validation_report.json').write_text(
    json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
)
print(json.dumps(report, ensure_ascii=False, indent=2))
if report['issues']:
    raise SystemExit(1)
