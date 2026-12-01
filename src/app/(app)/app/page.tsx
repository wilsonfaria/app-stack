import { LayoutGrid } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { EmptyState, PageHeader } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Painel" };

export default function DashboardPage() {
  return (
    <>
      <Suspense fallback={<Skeleton className="h-14 w-72" />}>
        <Greeting />
      </Suspense>
      <EmptyState
        icon={LayoutGrid}
        title="Nenhum módulo ainda"
        description="Os indicadores e atalhos dos módulos da aplicação aparecem aqui."
      />
    </>
  );
}

// Reads the session: stays inside <Suspense> so the rest of the page prerenders (Cache Components).
async function Greeting() {
  const user = await requireUser();
  const firstName = user.name.split(" ")[0];
  return <PageHeader title={`Olá, ${firstName}`} description="Visão geral da sua conta." />;
}
