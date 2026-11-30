import "dotenv/config";

// Unit tests must not depend on real secrets.
process.env.SKIP_ENV_VALIDATION ??= "1";
process.env.EMBEDDING_PROVIDER = "fake";
