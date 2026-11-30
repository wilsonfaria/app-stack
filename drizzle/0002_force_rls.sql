-- The app connects as the table owner, which bypasses RLS by default.
-- FORCE makes the owner obey the policies too, so a query outside withUserScope() returns nothing.
ALTER TABLE "documents" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "document_chunks" FORCE ROW LEVEL SECURITY;
