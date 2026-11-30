"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SearchForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  return (
    <form
      role="search"
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        const next = new URLSearchParams(params);
        if (q) next.set("q", q);
        else next.delete("q");
        startTransition(() => router.push(`?${next.toString()}`));
      }}
    >
      <label htmlFor="q" className="sr-only">
        O que você procura?
      </label>
      <Input
        id="q"
        name="q"
        defaultValue={params.get("q") ?? ""}
        placeholder="Ex.: prazos de entrega do contrato"
        maxLength={500}
      />
      <Button type="submit" variant="secondary" disabled={pending}>
        <Search data-icon="inline-start" aria-hidden />
        Buscar
      </Button>
    </form>
  );
}
