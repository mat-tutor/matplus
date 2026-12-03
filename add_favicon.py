from pathlib import Path
import re

# Папка, в которой лежит этот скрипт
ROOT = Path(__file__).resolve().parent

ICON_FILES = ["favicon.ico", "favicon.png"]

modified = 0
skipped = 0

for html_file in ROOT.rglob("*.html"):
    # Не трогаем служебные папки
    if any(part in {".git", "node_modules"} for part in html_file.parts):
        continue

    content = html_file.read_text(encoding="utf-8")
    additions = []

    for icon in ICON_FILES:
        # Проверяем, подключён ли уже этот файл
        pattern = rf'href=["\'][^"\']*{re.escape(icon)}["\']'
        if re.search(pattern, content, re.IGNORECASE):
            continue

        relative_path = Path(
            __import__("os").path.relpath(ROOT / icon, html_file.parent)
        ).as_posix()

        if not relative_path.startswith("."):
            relative_path = "./" + relative_path

        if icon.endswith(".ico"):
            additions.append(
                f'<link rel="icon" href="{relative_path}" sizes="any">'
            )
        else:
            additions.append(
                f'<link rel="icon" type="image/png" href="{relative_path}">'
            )

    if not additions:
        skipped += 1
        continue

    if not re.search(r"</head\s*>", content, re.IGNORECASE):
        print(f"Пропущен (нет head): {html_file.relative_to(ROOT)}")
        continue

    block = "\n    " + "\n    ".join(additions) + "\n"

    content = re.sub(
        r"</head\s*>",
        lambda match: block + match.group(0),
        content,
        count=1,
        flags=re.IGNORECASE
    )

    html_file.write_text(content, encoding="utf-8")
    modified += 1
    print(f"Готово: {html_file.relative_to(ROOT)}")

print("\n-------------------------")
print(f"Изменено файлов: {modified}")
print(f"Без изменений: {skipped}")
print("-------------------------")