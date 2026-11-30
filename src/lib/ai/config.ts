/**
 * Vector size is fixed by the database column. Changing the embedding model to one with a
 * different size requires a migration + re-embedding every chunk (see docs/adr/0004).
 */
export const EMBEDDING_DIMENSIONS = 1536;
