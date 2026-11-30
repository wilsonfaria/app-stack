import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { auth } from "./server";

/** Narrow user shape. Never hand the raw session to components. */
export type CurrentUser = {
  id: string;
  name: string;
  email: string;
};

/**
 * Reads the session once per request (React cache).
 * Returns null when signed out. Call it only behind a <Suspense> boundary:
 * with Cache Components, reading headers outside one fails the build.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { id, name, email } = session.user;
  return { id, name, email };
});

/**
 * Data Access Layer guard. Every Server Action, Route Handler and query that
 * touches private data calls this first. UI checks are not authorization.
 */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}
