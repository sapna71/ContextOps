from app.ingest import chunk_text

def test_code_splits_on_definitions() -> None:
    code = "def a():\n    return 1\n\n" + "def b():\n    " + "x = 1\n    " * 120 + "return 2\n"
    chunks = chunk_text(code, "m.py", limit=300)
    assert chunks[0].startswith("def a") and any(c.startswith("def b") for c in chunks[1:])
    assert all(len(c) <= 300 for c in chunks)

def test_prose_chunks_overlap_and_stay_bounded() -> None:
    text = "\n\n".join(f"Paragraph {i} " + "word " * 40 for i in range(6))
    chunks = chunk_text(text, "notes.md", limit=500)
    assert len(chunks) > 1 and chunks[1].startswith("word")
    assert all(len(c) <= 500 + 150 + 2 for c in chunks)

def test_empty_text_gives_no_chunks() -> None:
    assert chunk_text("  \n\n ") == []