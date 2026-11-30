-- pgvector must exist before any vector column. Image: pgvector/pgvector:pg17 (>= 0.8 for iterative HNSW scans).
CREATE EXTENSION IF NOT EXISTS vector;
