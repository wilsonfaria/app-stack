import { FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState, ErrorState, PageHeader, TableSkeleton } from "@/components/states";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

export const metadata: Metadata = { title: "Design system" };

const semantic = [
  "background",
  "foreground",
  "primary",
  "secondary",
  "muted",
  "accent",
  "destructive",
  "success",
  "warning",
  "info",
  "border",
  "ring",
];
const brand = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];

/**
 * Living reference of the visual system. Every new component is added here.
 * Review screens against this page, not against memory.
 */
export default function DesignPage() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-12 px-6 py-10">
      <div className="flex items-start justify-between gap-4">
        <PageHeader title="Design system" description="Tokens, componentes e estados usados em todas as aplicações." />
        <div className="flex items-center gap-1">
          <Button variant="ghost" nativeButton={false} render={<Link href="/" />}>
            Início
          </Button>
          <ThemeToggle />
        </div>
      </div>

      <Section
        title="Cores da marca"
        description="Altere --brand-hue em src/styles/tokens.css para mudar a identidade."
      >
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
          {brand.map((step) => (
            <div key={step} className="space-y-1">
              <div className="h-12 rounded-lg border" style={{ background: `var(--brand-${step})` }} />
              <p className="text-xs text-muted-foreground tabular-nums">{step}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Cores semânticas" description="Componentes usam somente estes nomes, nunca cores soltas.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {semantic.map((name) => (
            <div key={name} className="space-y-1">
              <div className="h-12 rounded-lg border" style={{ background: `var(--${name})` }} />
              <p className="text-xs font-medium">{name}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Tipografia">
        <div className="space-y-3">
          <p className="text-4xl font-semibold tracking-tight">Título de página 4xl</p>
          <p className="text-2xl font-semibold tracking-tight">Título de seção 2xl</p>
          <p className="text-lg font-medium">Subtítulo lg</p>
          <p>Texto padrão para conteúdo e formulários.</p>
          <p className="text-sm text-muted-foreground">Texto auxiliar, descrições e legendas.</p>
          <p className="font-mono text-sm">font-mono · 0123456789</p>
        </div>
      </Section>

      <Section title="Botões">
        <div className="flex flex-wrap items-center gap-2">
          <Button>Principal</Button>
          <Button variant="secondary">Secundário</Button>
          <Button variant="outline">Contorno</Button>
          <Button variant="ghost">Discreto</Button>
          <Button variant="destructive">Excluir</Button>
          <Button variant="link">Link</Button>
          <Button disabled>Desabilitado</Button>
          <Button size="sm">Pequeno</Button>
          <Button size="lg">Grande</Button>
        </div>
      </Section>

      <Section title="Badges de situação">
        <div className="flex flex-wrap gap-2">
          <Badge>Padrão</Badge>
          <Badge variant="secondary">Na fila</Badge>
          <Badge variant="info">Processando</Badge>
          <Badge variant="success">Concluído</Badge>
          <Badge variant="warning">Atenção</Badge>
          <Badge variant="destructive">Falhou</Badge>
          <Badge variant="outline">Contorno</Badge>
        </div>
      </Section>

      <Section title="Formulário">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Novo cadastro</CardTitle>
            <CardDescription>Rótulo em todo campo, erro abaixo dele, ação principal no fim.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="d-name">Nome</Label>
              <Input id="d-name" placeholder="Maria Silva" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="d-email">E-mail</Label>
              <Input id="d-email" aria-invalid defaultValue="maria@" />
              <p className="text-xs text-destructive">Informe um e-mail válido.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="d-notes">Observações</Label>
              <Textarea id="d-notes" rows={3} />
            </div>
          </CardContent>
          <CardFooter className="justify-end gap-2">
            <Button variant="outline">Cancelar</Button>
            <Button>Salvar</Button>
          </CardFooter>
        </Card>
      </Section>

      <Section title="Tabela">
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Indicador</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead className="text-right">Valor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Satisfação dos cooperados</TableCell>
                <TableCell>
                  <Badge variant="success">No alvo</Badge>
                </TableCell>
                <TableCell className="text-right tabular-nums">92,4%</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Tempo médio de atendimento</TableCell>
                <TableCell>
                  <Badge variant="warning">Atenção</Badge>
                </TableCell>
                <TableCell className="text-right tabular-nums">14 min</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </Section>

      <Section title="Estados de tela" description="Toda tela trata carregando, vazio, erro e sucesso.">
        <div className="grid gap-4 md:grid-cols-3">
          <TableSkeleton rows={3} />
          <EmptyState
            icon={FileText}
            title="Nenhum registro"
            description="Quando houver dados, eles aparecem aqui."
            action={<Button size="sm">Criar o primeiro</Button>}
          />
          <ErrorState
            action={
              <Button size="sm" variant="outline">
                Tentar novamente
              </Button>
            }
          />
        </div>
      </Section>
    </div>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      <Separator />
      {children}
    </section>
  );
}
