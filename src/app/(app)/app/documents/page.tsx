import type { Metadata } from "next";
import { Suspense } from "react";

import { ErrorState, PageHeader, TableSkeleton } from "@/components/states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listDocuments, searchDocuments } from "@/modules/documents";
import { CreateDocumentForm, DocumentsTable, SearchForm, SearchResults } from "@/modules/documents/components";
import { listDocumentsSchema, searchSchema } from "@/modules/documents/validation";

export const metadata: Metadata = { title: "Documentos" };

export default function DocumentsPage({ searchParams }: PageProps<"/app/documents">) {
  return (
    <>
      <PageHeader title="Documentos" description="Envie textos e pesquise pelo significado, não só por palavras." />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Busca semântica</CardTitle>
              <CardDescription>Usa pgvector com o mesmo controle de acesso dos documentos.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Suspense>
                <SearchForm />
              </Suspense>
              <Suspense fallback={<TableSkeleton rows={3} />}>
                <Search searchParams={searchParams} />
              </Suspense>
            </CardContent>
          </Card>

          <Suspense fallback={<TableSkeleton />}>
            <List searchParams={searchParams} />
          </Suspense>
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Novo documento</CardTitle>
            <CardDescription>Cole o texto ou envie um arquivo .txt / .md (até 2 MB).</CardDescription>
          </CardHeader>
          <CardContent>
            <CreateDocumentForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

type SP = PageProps<"/app/documents">["searchParams"];

async function Search({ searchParams }: { searchParams: SP }) {
  const parsed = searchSchema.safeParse(await searchParams);
  if (!parsed.success) return null;
  const hits = await searchDocuments(parsed.data.q).catch(() => null);
  if (!hits) {
    return <ErrorState description="A busca não está disponível agora. Verifique o provedor de embeddings." />;
  }
  return <SearchResults hits={hits} />;
}

async function List({ searchParams }: { searchParams: SP }) {
  const parsed = listDocumentsSchema.safeParse({ page: (await searchParams).page ?? 1 });
  const data = await listDocuments(parsed.success ? parsed.data.page : 1);
  return <DocumentsTable {...data} />;
}
