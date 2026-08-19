import json
import re
from pathlib import Path

paths = [
    Path('/home/user/workspace/espanol-peru/data/numeros.json'),
    Path('/home/user/workspace/espanol-peru/data/tiempo.json'),
    Path('/home/user/workspace/espanol-peru/data/cantidades.json'),
]
all_vocab = {}
report = []
for path in paths:
    data = json.loads(path.read_text(encoding='utf-8'))
    lessons = data['lessons']
    errors = []
    if not 4 <= len(lessons) <= 6:
        errors.append(f'lessons={len(lessons)}')
    vocab = []
    for lesson in lessons:
        vc = len(lesson['vocab'])
        pc = len(lesson['phrases'])
        if not 8 <= vc <= 12:
            errors.append(f"{lesson['id']}: vocab={vc}")
        if not 5 <= pc <= 8:
            errors.append(f"{lesson['id']}: phrases={pc}")
        for phrase in lesson['phrases']:
            word_count = len(re.findall(r"[^\s]+", phrase['es']))
            if not 3 <= word_count <= 9:
                errors.append(f"{lesson['id']}: phrase length {word_count}: {phrase['es']}")
        vocab.extend(item['es'] for item in lesson['vocab'])
    unique = set(vocab)
    if len(unique) != len(vocab):
        errors.append('duplicate vocab inside unit')
    if not 40 <= len(unique) <= 60:
        errors.append(f'unique vocab={len(unique)}')
    all_vocab[path.name] = unique
    report.append({'path': str(path), 'lessons': len(lessons), 'unique_vocab': len(unique), 'errors': errors})

names = list(all_vocab)
for index, left in enumerate(names):
    for right in names[index + 1:]:
        overlap = sorted(all_vocab[left] & all_vocab[right])
        if overlap:
            for item in report:
                if item['path'].endswith(left) or item['path'].endswith(right):
                    item['errors'].append(f'cross-unit overlap {left}/{right}: {overlap}')

Path('/home/user/workspace/espanol-peru/content_validation_report.json').write_text(
    json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
)
for item in report:
    print(f"{item['path']}: lessons={item['lessons']}, unique_vocab={item['unique_vocab']}, errors={item['errors']}")
if any(item['errors'] for item in report):
    raise SystemExit(1)
