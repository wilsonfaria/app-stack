import { CheckCircle2, FileText, Layers, Loader } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getDocumentStats } from "@/modules/documents";

export const metadata: Metadata = { title: "Painel" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Painel"
        description="Visão geral da sua conta."
        actions={
          <Button nativeButton={false} render={<Link href="/app/documents" />}>
            Novo documento
          </Button>
        }
      />
      <Suspense fallback={<StatsSkeleton />}>
        <Stats />
      </Suspense>
    </>
  );
}

async function Stats() {
  const stats = await getDocumentStats();
  const cards = [
    { label: "Documentos", value: stats.total, icon: FileText },
    { label: "Indexados", value: stats.ready, icon: CheckCircle2 },
    { label: "Em processamento", value: stats.inProgress, icon: Loader },
    { label: "Trechos vetorizados", value: stats.chunks, icon: Layers },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map(({ label, value, icon: Icon }) => (
        <Card key={label}>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
            <Icon className="size-4 text-muted-foreground" aria-hidden />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold tabular-nums">{value.toLocaleString("pt-BR")}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-28 rounded-xl" />
      ))}
    </div>
  );
}
