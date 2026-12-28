# ContextOps API
```
docker compose up -d
python -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload      # docs at http://localhost:8000/docs
```
Endpoints: `POST /auth/register|login|logout`, `GET /auth/me`, `GET /sources`, `POST /sources/upload`, `DELETE /sources/{id}`, `GET /search?q=`.
Keyword search is Postgres full-text (ts_rank), not true BM25.

## 7-day plan
1. **Done:** setup, auth (HTTP-only cookie), uploads, chunking, keyword search.
2. Connect the frontend: replace `context-data.ts` mocks and the `localStorage` login with API calls; add Alembic and tests.
3. Dense search: embed chunks into `Chunk.embedding`, add vector search, hybrid and RRF.
4. Ask: LLM answers with citations and a saved query history.
5. GitHub: repo sync as a background job (code and README chunks).
6. Evaluation: 30 labelled questions, Recall@5, MRR, NDCG; Retrieval Lab compares strategies for real.
7. Change impact and incidents from real data, then Docker, deploy and README polish.

## Tests and migrations (day 2)
```
pip install -r requirements-dev.txt
pytest                                   # needs the database running
AUTO_CREATE_TABLES=false alembic revision --autogenerate -m init   # on an empty database
AUTO_CREATE_TABLES=false alembic upgrade head
```
Frontend: copy `.env.local.example` to `.env.local` and run `npm run dev` next to the API.

## Search modes (day 3)
`GET /search?q=...&mode=bm25|dense|hybrid|rrf` (default `rrf`) and `GET /search/compare?q=...` return every mode with per-method ranks.
Dense search uses fastembed `BAAI/bge-small-en-v1.5` (downloads ~130 MB on first use); set `EMBEDDING_BACKEND=hash` to run offline.
Existing databases need the new HNSW index: `docker compose down -v` and restart, or use Alembic. Run `POST /sources/reindex` to embed older chunks.

## Ask (day 4)
`POST /ask {question, mode}` retrieves the top 5 chunks, asks Gemini 2.5 Flash to answer with `[n]` citations, and saves the result. `GET /ask/history` lists your past questions.
Set `GEMINI_API_KEY` in `.env` (create a key in Google AI Studio). Without it, `/ask` returns 503. The new `ask_history` table is created automatically; with Alembic, generate a new migration.

## GitHub sync (day 5)
`POST /sources/github {repo: "owner/name"}` creates the source and indexes it in a background job (`202 Accepted`). `POST /sources/{id}/sync` re-syncs, `GET /sources/jobs` lists recent jobs.
Public repos work without a token; set `GITHUB_TOKEN` for private repos and higher rate limits. Only the default branch is read: docs and common code files, max 150 files, 100 KB each, 2000 chunks.
Jobs run inside the API process, so a restart marks unfinished jobs as failed. A real queue (Celery or RQ) is the production upgrade.

## Reranking and evaluation (day 6)
`mode=rerank` re-scores the top 20 hybrid (RRF) results with a cross-encoder (`Xenova/ms-marco-MiniLM-L-6-v2`, downloaded on first use; `RERANK_BACKEND=overlap` for offline tests).
`POST /eval/cases` stores a test question with its expected source (and optional text it must contain). `POST /eval/run` scores all five strategies: Recall@k (share of questions with a relevant hit in the top k), MRR and NDCG@k. `GET /eval/runs` returns history.
Faithfulness (LLM-judged) is not implemented yet.

## Retrieval quality update
Chunking now overlaps prose chunks (150 chars) and splits code at top-level definitions. Queries get the BGE retrieval prefix. Dense hits below `MIN_DENSE_SCORE` (default 0.4) are dropped, so Ask answers "could not find" instead of guessing; tune this value using the Evaluation page.
