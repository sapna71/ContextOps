import io
import re
from pypdf import PdfReader

CODE_EXT = (".py", ".ts", ".tsx", ".js", ".jsx", ".go", ".java", ".rs", ".rb", ".kt")
# Top-level definitions start a new unit, so a function is not cut in half.
BOUNDARY = re.compile(r"(?m)^(?=(?:async def|def|class|function|export|func|fn|public|private|interface|impl)\b)")

def extract_text(filename: str, data: bytes) -> str:
    if filename.lower().endswith(".pdf"):
        return "\n\n".join(page.extract_text() or "" for page in PdfReader(io.BytesIO(data)).pages)
    return data.decode("utf-8", errors="replace")

def _units(text: str, code: bool) -> list[str]:
    parts = BOUNDARY.split(text) if code else re.split(r"\n\s*\n", text)
    return [p.strip("\n") for p in parts if p.strip()]

def _split_long(unit: str, limit: int, overlap: int) -> list[str]:
    """Cut an oversized unit at line or word breaks, repeating `overlap` characters between pieces."""
    pieces: list[str] = []
    start = 0
    while start < len(unit):
        end = min(start + limit, len(unit))
        if end < len(unit):
            cut = max(unit.rfind("\n", start, end), unit.rfind(" ", start, end))
            if cut > start + limit // 2:
                end = cut
        pieces.append(unit[start:end].strip())
        if end >= len(unit):
            break
        start = max(end - overlap, start + 1)
    return [p for p in pieces if p]

def chunk_text(text: str, filename: str = "", limit: int = 1000, overlap: int = 150) -> list[str]:
    """Pack paragraphs (or, for code, top-level definitions) into chunks of about `limit` characters.
    Prose chunks repeat the tail of the previous chunk so a fact on a boundary is not lost."""
    code = filename.lower().endswith(CODE_EXT)
    sep = "\n" if code else "\n\n"
    chunks: list[str] = []
    current = ""
    for unit in _units(text, code):
        if len(unit) > limit:
            if current:
                chunks.append(current)
                current = ""
            chunks.extend(_split_long(unit, limit, overlap))
        elif current and len(current) + len(sep) + len(unit) > limit:
            chunks.append(current)
            tail = current[-overlap:]
            current = unit if code else f"{tail[tail.find(' ') + 1:]}{sep}{unit}"
        else:
            current = f"{current}{sep}{unit}" if current else unit
    if current:
        chunks.append(current)
    return chunks