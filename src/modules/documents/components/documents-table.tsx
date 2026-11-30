import { FileText } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import type { DocumentListItem } from "../queries";
import { DeleteDocumentButton } from "./delete-document-button";

const statusLabel = {
  pending: { label: "Na fila", variant: "secondary" },
  processing: { label: "Indexando", variant: "info" },
  ready: { label: "Pronto", variant: "success" },
  failed: { label: "Falhou", variant: "destructive" },
} as const;

const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

export function DocumentsTable({
  items,
  page,
  totalPages,
  total,
}: {
  items: DocumentListItem[];
  page: number;
  totalPages: number;
  total: number;
}) {
  if (total === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="Nenhum documento ainda"
        description="Envie o primeiro documento pelo formulário ao lado. Ele será dividido em trechos e indexado."
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Título</TableHead>
              <TableHead className="w-32">Situação</TableHead>
              <TableHead className="hidden w-40 sm:table-cell">Criado em</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((doc) => {
              const status = statusLabel[doc.status];
              return (
                <TableRow key={doc.id}>
                  <TableCell className="max-w-0 truncate font-medium">{doc.title}</TableCell>
                  <TableCell>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground tabular-nums sm:table-cell">
                    {dateFmt.format(doc.createdAt)}
                  </TableCell>
                  <TableCell>
                    <DeleteDocumentButton id={doc.id} title={doc.title} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <nav aria-label="Paginação" className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {total.toLocaleString("pt-BR")} documento{total === 1 ? "" : "s"} · página {page} de {totalPages}
        </span>
        <div className="flex gap-2">
          <PageLink page={page - 1} disabled={page <= 1}>
            Anterior
          </PageLink>
          <PageLink page={page + 1} disabled={page >= totalPages}>
            Próxima
          </PageLink>
        </div>
      </nav>
    </div>
  );
}

function PageLink({ page, disabled, children }: { page: number; disabled: boolean; children: React.ReactNode }) {
  if (disabled) {
    return (
      <Button variant="outline" size="sm" disabled>
        {children}
      </Button>
    );
  }
  return (
    <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`?page=${page}`} />}>
      {children}
    </Button>
  );
}
