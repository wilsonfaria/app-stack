import { ArrowRight, Database, LayoutDashboard, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

const features = [
  {
    icon: LayoutDashboard,
    title: "Interface consistente",
    text: "Design tokens, shadcn/ui e estados de tela padronizados.",
  },
  { icon: Database, title: "PostgreSQL + pgvector", text: "Dados relacionais e busca semântica no mesmo banco." },
  { icon: ShieldCheck, title: "Seguro por padrão", text: "Autenticação, RLS, rate limit e headers de segurança." },
];

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
        <span className="font-semibold tracking-tight">{process.env.NEXT_PUBLIC_APP_NAME ?? "App Stack"}</span>
        <nav className="flex items-center gap-1">
          <Button variant="ghost" nativeButton={false} render={<Link href="/design" />}>
            Design system
          </Button>
          <Button variant="ghost" nativeButton={false} render={<Link href="/sign-in" />}>
            Entrar
          </Button>
          <ThemeToggle />
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-16 px-6 py-16">
        <section className="max-w-2xl space-y-6">
          <p className="text-sm font-medium text-primary">Next.js · TypeScript · PostgreSQL</p>
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Base pronta para aplicações limpas, bonitas e escaláveis.
          </h1>
          <p className="text-lg text-pretty text-muted-foreground">
            Comece pelo que a aplicação precisa resolver. Autenticação, banco, fila, busca vetorial e deploy já estão
            configurados.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" nativeButton={false} render={<Link href="/sign-up" />}>
              Criar conta <ArrowRight data-icon="inline-end" />
            </Button>
            <Button size="lg" variant="outline" nativeButton={false} render={<Link href="/app" />}>
              Abrir o painel
            </Button>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="space-y-2 rounded-xl border bg-card p-5">
              <Icon className="size-5 text-primary" aria-hidden />
              <h2 className="font-medium">{title}</h2>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
