-- Restricted role used by the app at runtime (DATABASE_URL).
-- Superusers and table owners skip row-level security; this role does not.
-- Locally the role is created with a password by docker/postgres/init.
-- Elsewhere it is created here without login: enable it once with
--   ALTER ROLE app_runtime WITH LOGIN PASSWORD '...';
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END
$$;--> statement-breakpoint

GRANT USAGE ON SCHEMA public TO app_runtime;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_runtime;--> statement-breakpoint
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_runtime;--> statement-breakpoint

-- Tables created by later migrations (run by the admin role) get the same grants automatically.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_runtime;--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO app_runtime;--> statement-breakpoint

-- pg-boss creates and manages its own "pgboss" schema on first start.
DO $$
BEGIN
  EXECUTE format('GRANT CREATE ON DATABASE %I TO app_runtime', current_database());
END
$$;
