import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";

import { MainNav } from "./main-nav";
import { UserMenu } from "./user-menu";

/**
 * Authenticated shell. The proxy (src/proxy.ts) redirects visitors without a session cookie;
 * the real check happens in requireUser() inside every page, action and query.
 * The session read stays inside <Suspense> so the shell prerenders (Cache Components).
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-1 flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col border-b bg-sidebar text-sidebar-foreground md:w-60 md:border-r md:border-b-0">
        <div className="flex h-14 items-center px-4 font-semibold tracking-tight">
          {process.env.NEXT_PUBLIC_APP_NAME ?? "App Stack"}
        </div>
        <MainNav />
        <div className="mt-auto border-t p-3">
          <Suspense fallback={<Skeleton className="h-10 w-full" />}>
            <UserMenu />
          </Suspense>
        </div>
      </aside>
      <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
        <div className="mx-auto w-full max-w-6xl space-y-6">{children}</div>
      </main>
    </div>
  );
}
