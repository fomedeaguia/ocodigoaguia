#!/usr/bin/env python3
"""Extrai os 12 capítulos do PDF do Fome para JSON privado.

Uso:
  python3 scripts/extract-book.py ~/workspace/user/files/OCODIGOAGUIA.pdf /tmp/codigo-aguia-capitulos.json

O JSON gerado contém o texto completo do ebook. Ele nunca entra no
repositório público. Guarde fora do repo e importe com
scripts/import-book.mjs para o armazenamento privado do Worker.
"""
import json
import re
import subprocess
import sys

CHAPTERS = [
    "O Despertar da Águia",
    "A Visão da Altitude",
    "Os 5 Arquivos Mentais que Bloqueiam a Riqueza",
    "A Mentalidade do Empreendedor Digital",
    "Hábitos de Alta Performance",
    "O Poder do Foco Singular",
    "Disciplina Financeira: O Fundamento da Riqueza",
    "Resiliência: Voando na Tempestade",
    "Construindo Seu Negócio Digital do Zero",
    "Autoridade Digital: Tornando-se Referência",
    "Múltiplas Fontes de Renda no Digital",
    "O Voo Contínuo: Legado e Liberdade",
]


def clean(page: str) -> str:
    lines = []
    for line in page.splitlines():
        text = line.strip()
        if re.match(r"^Capítulo \d+ – .* \| Pág: \d+$", text):
            continue
        lines.append(text)
    # Junta linhas quebradas do PDF em parágrafos.
    paragraphs = []
    current = ""
    for line in lines:
        if not line:
            if current:
                paragraphs.append(current)
                current = ""
            continue
        current = f"{current} {line}".strip() if current else line
        if re.search(r"[.!?:;”\"]$", line) and len(current) > 180:
            paragraphs.append(current)
            current = ""
    if current:
        paragraphs.append(current)
    return "\n\n".join(paragraphs).strip()


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    pdf, out = sys.argv[1], sys.argv[2]
    raw = subprocess.run(
        ["pdftotext", "-layout", pdf, "-"], capture_output=True, text=True, check=True
    ).stdout
    pages = raw.split("\f")
    starts = []
    for number in range(1, 13):
        pattern = re.compile(rf"Capítulo {number} – .* \| Pág:")
        first = next((i for i, page in enumerate(pages) if pattern.search(page)), None)
        if first is None:
            raise SystemExit(f"Capítulo {number} não encontrado no PDF.")
        # A página de título do capítulo vem logo antes da primeira
        # página numerada do capítulo.
        starts.append(max(0, first - 1))
    chapters = []
    for index, title in enumerate(CHAPTERS):
        start = starts[index]
        end = starts[index + 1] if index + 1 < len(starts) else len(pages)
        body = "\n\n".join(clean(page) for page in pages[start:end] if clean(page))
        # Remove o título repetido da página de abertura.
        body = re.sub(rf"^{re.escape(title)}\s*", "", body)
        if len(body) < 1000:
            raise SystemExit(f"Capítulo {index + 1} curto demais: {len(body)} caracteres.")
        chapters.append({"number": index + 1, "title": title, "body": body})
    with open(out, "w", encoding="utf-8") as fh:
        json.dump({"chapters": chapters}, fh, ensure_ascii=False)
    print(
        "capítulos:",
        len(chapters),
        "caracteres:",
        sum(len(c["body"]) for c in chapters),
        "arquivo privado:",
        out,
    )


if __name__ == "__main__":
    main()
