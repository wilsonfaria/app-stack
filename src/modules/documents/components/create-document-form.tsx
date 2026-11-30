"use client";

import { Loader2 } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { createDocument, type ActionResult } from "../actions";

export function CreateDocumentForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(createDocument, null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      formRef.current?.reset();
    } else {
      toast.error(state.message);
    }
  }, [state]);

  const errors = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <form ref={formRef} action={action} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="title">Título</Label>
        <Input id="title" name="title" required minLength={3} maxLength={200} aria-invalid={!!errors?.title} />
        {errors?.title && <p className="text-xs text-destructive">{errors.title[0]}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="content">Conteúdo</Label>
        <Textarea id="content" name="content" rows={8} aria-invalid={!!errors?.content} />
        {errors?.content && <p className="text-xs text-destructive">{errors.content[0]}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="file">Ou envie um arquivo</Label>
        <Input id="file" name="file" type="file" accept=".txt,.md,text/plain,text/markdown" />
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden />}
        Salvar e indexar
      </Button>
    </form>
  );
}
