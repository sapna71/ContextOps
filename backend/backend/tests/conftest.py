import os
os.environ.setdefault("EMBEDDING_BACKEND", "hash")  # offline, deterministic
os.environ.setdefault("RERANK_BACKEND", "overlap")
os.environ.setdefault("MIN_DENSE_SCORE", "0")  # hash embeddings are not calibrated