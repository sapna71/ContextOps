# ContextOps API
```
docker compose up -d
python -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload      # docs at http://localhost:8000/docs
```
Endpoints: `POST /auth/register|login|logout`, `GET /auth/me`, `GET /sources`, `POST /sources/upload`, `DELETE /sources/{id}`, `GET /search?q=`.
Search is Postgres full-text (ts_rank), not true BM25.

## 7-day plan
1. **Done:** setup, auth (HTTP-only cookie), uploads, chunking, keyword search.
2. Connect the frontend: replace `context-data.ts` mocks and the `localStorage` login with API calls; add Alembic and tests.
3. Dense search: embed chunks into `Chunk.embedding`, add vector search, hybrid and RRF.
4. Ask: LLM answers with citations and a saved query history.
5. GitHub: repo sync as a background job (code and README chunks).
6. Evaluation: 30 labelled questions, Recall@5, MRR, NDCG; Retrieval Lab compares strategies for real.
7. Change impact and incidents from real data, then Docker, deploy and README polish.
