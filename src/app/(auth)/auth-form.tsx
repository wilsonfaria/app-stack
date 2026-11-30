"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Turnstile } from "@/components/turnstile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn, signUp } from "@/lib/auth/client";
import { safeRedirectPath } from "@/lib/security/redirect";

const signInSchema = z.object({
  email: z.email("Informe um e-mail válido."),
  password: z.string().min(1, "Informe a senha."),
});

const signUpSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome."),
  email: z.email("Informe um e-mail válido."),
  password: z.string().min(10, "Use pelo menos 10 caracteres.").max(128),
});

type Mode = "sign-in" | "sign-up";
type FormValues = { name?: string; email: string; password: string };

const copy = {
  "sign-in": {
    title: "Entrar",
    description: "Acesse sua conta para continuar.",
    submit: "Entrar",
    alt: { text: "Ainda não tem conta?", link: "/sign-up", label: "Criar conta" },
  },
  "sign-up": {
    title: "Criar conta",
    description: "Leva menos de um minuto.",
    submit: "Criar conta",
    alt: { text: "Já tem conta?", link: "/sign-in", label: "Entrar" },
  },
} as const;

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeRedirectPath(params.get("next"));
  const [error, setError] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const t = copy[mode];

  const form = useForm<FormValues>({
    resolver: zodResolver(mode === "sign-in" ? signInSchema : signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: FormValues) {
    setError(null);
    const fetchOptions = captchaToken ? { headers: { "x-captcha-response": captchaToken } } : undefined;
    const result =
      mode === "sign-in"
        ? await signIn.email({ email: values.email, password: values.password, fetchOptions })
        : await signUp.email({ name: values.name ?? "", email: values.email, password: values.password, fetchOptions });

    if (result.error) {
      // Same message for unknown e-mail and wrong password: do not reveal which accounts exist.
      setError(
        result.error.status === 429
          ? "Muitas tentativas. Aguarde um minuto e tente novamente."
          : mode === "sign-in"
            ? "E-mail ou senha incorretos."
            : (result.error.message ?? "Não foi possível criar a conta."),
      );
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t.title}</CardTitle>
        <CardDescription>{t.description}</CardDescription>
      </CardHeader>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <CardContent className="space-y-4">
          {mode === "sign-up" && (
            <Field id="name" label="Nome" error={errors.name?.message}>
              <Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...form.register("name")} />
            </Field>
          )}
          <Field id="email" label="E-mail" error={errors.email?.message}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              aria-invalid={!!errors.email}
              {...form.register("email")}
            />
          </Field>
          <Field id="password" label="Senha" error={errors.password?.message}>
            <Input
              id="password"
              type="password"
              autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
              aria-invalid={!!errors.password}
              {...form.register("password")}
            />
          </Field>
          <Turnstile onToken={setCaptchaToken} />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-3 pt-2">
          <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden />}
            {t.submit}
          </Button>
          <p className="text-sm text-muted-foreground">
            {t.alt.text}{" "}
            <Link href={t.alt.link} className="font-medium text-primary hover:underline">
              {t.alt.label}
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
