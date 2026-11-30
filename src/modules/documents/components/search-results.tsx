import { SearchX } from "lucide-react";

import { EmptyState } from "@/components/states";

import type { SearchHit } from "../queries";

export function SearchResults({ hits }: { hits: SearchHit[] }) {
  if (hits.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="Nenhum trecho encontrado"
        description="Tente outras palavras ou envie mais documentos."
      />
    );
  }
  return (
    <ol className="divide-y rounded-lg border">
      {hits.map((hit, i) => (
        <li key={`${hit.documentId}-${i}`} className="space-y-1 p-4">
          <div className="flex items-center justify-between gap-4">
            <p className="font-medium">{hit.title}</p>
            <span className="text-xs text-muted-foreground tabular-nums">{Math.round(hit.score * 100)}% similar</span>
          </div>
          <p className="line-clamp-3 text-sm text-muted-foreground">{hit.snippet}</p>
        </li>
      ))}
    </ol>
  );
}
