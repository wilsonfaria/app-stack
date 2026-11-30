#!/usr/bin/env node
/**
 * App Stack — bootstrap de um projeto novo (sem dependências: roda antes do `pnpm install`).
 *
 *   git clone https://github.com/wilsonfaria/app-stack.git meu-projeto
 *   cd meu-projeto
 *   node scripts/setup.mjs
 *
 * Primeira execução (clone do template):
 *   1. pergunta o nome do projeto e a URL do repositório NOVO
 *   2. apaga o histórico do template e cria um git novo (origin = repositório novo)
 *      O template fica como remote "template" com push DESATIVADO: nunca é alterado.
 *   3. gera o .env com segredos aleatórios e uma porta livre para o Postgres
 *   4. instala os pacotes, sobe o Postgres (Docker), aplica as migrações e valida
 *   5. faz o primeiro commit e o push para o repositório novo
 *
 * Em um clone do projeto (colega de equipe), só prepara o ambiente: .env, pacotes, banco e migrações.
 *
 * Opções: --name "Meu App" --repo <url> --yes (aceita padrões, sem perguntas) --no-push --skip-check
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { basename, join, resolve } from "node:path";
import { stdin as input, stdout as output } from "node:process";
import { createInterface } from "node:readline/promises";

const TEMPLATE_REPO = "wilsonfaria/app-stack";
const root = resolve(import.meta.dirname, "..");
process.chdir(root);

// ---------- helpers ----------
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const yes = flag("yes");

const c = {
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
};
const step = (msg) => console.log(`\n${c.bold("▸")} ${c.bold(msg)}`);
const ok = (msg) => console.log(`  ${c.green("✓")} ${msg}`);
const warn = (msg) => console.log(`  ${c.yellow("!")} ${msg}`);
const fail = (msg) => {
  console.error(`\n${c.red("✗")} ${msg}`);
  process.exit(1);
};

function run(cmd, cmdArgs, { capture = false, allowFail = false } = {}) {
  const res = spawnSync(cmd, cmdArgs, {
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
    // Windows: npm/pnpm are .cmd shims and need a shell. git/docker/gh are .exe and must NOT
    // go through the shell, or arguments with spaces (commit message, URLs) get split.
    shell: process.platform === "win32" && ["pnpm", "npm", "npx"].includes(cmd),
  });
  if (res.status !== 0 && !allowFail) {
    fail(`Falhou: ${cmd} ${cmdArgs.join(" ")}${capture ? `\n${res.stderr ?? ""}` : ""}`);
  }
  return { ok: res.status === 0, out: (res.stdout ?? "").trim() };
}
const has = (cmd, versionArg = "--version") => run(cmd, [versionArg], { capture: true, allowFail: true }).ok;

const rl = createInterface({ input, output });
async function ask(question, fallback = "") {
  if (yes) return fallback;
  const answer = (await rl.question(`  ${question}${fallback ? c.dim(` (${fallback})`) : ""}: `)).trim();
  return answer || fallback;
}
async function confirm(question, def = true) {
  if (yes) return def;
  const answer = (await rl.question(`  ${question} ${c.dim(def ? "[S/n]" : "[s/N]")}: `)).trim().toLowerCase();
  if (!answer) return def;
  return ["s", "sim", "y", "yes"].includes(answer);
}

const slugify = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50) || "app";

const secret = () => randomBytes(32).toString("base64");
const password = () => randomBytes(18).toString("base64url");

function portFree(port) {
  return new Promise((done) => {
    const srv = createServer()
      .once("error", () => done(false))
      .once("listening", () => srv.close(() => done(true)))
      .listen(port, "127.0.0.1");
  });
}
async function freePort(start) {
  for (let p = start; p < start + 50; p++) if (await portFree(p)) return p;
  fail("Nenhuma porta livre encontrada para o Postgres.");
}

const isTemplateUrl = (url) => new RegExp(`${TEMPLATE_REPO.replace("/", "[/:]")}(\\.git)?/?$`, "i").test(url ?? "");

// ---------- 1. requirements ----------
step("Verificando requisitos");
const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor < 24) fail(`Node.js 24+ é necessário (atual: ${process.versions.node}).`);
ok(`Node.js ${process.versions.node}`);
if (!has("git")) fail("Git não encontrado.");
ok("Git");
if (!has("docker", "info")) fail("Docker não está rodando. Abra o Docker Desktop e rode de novo.");
ok("Docker");
if (!has("pnpm")) {
  warn("pnpm não encontrado.");
  if (await confirm("Instalar pnpm globalmente com npm (npm i -g pnpm@10)?")) run("npm", ["i", "-g", "pnpm@10"]);
  if (!has("pnpm")) fail("Instale o pnpm (https://pnpm.io/installation) e rode de novo.");
}
ok(`pnpm ${run("pnpm", ["--version"], { capture: true }).out}`);

// ---------- 2. detect mode ----------
const hasGit = existsSync(join(root, ".git"));
const origin = hasGit ? run("git", ["remote", "get-url", "origin"], { capture: true, allowFail: true }).out : "";
const freshFromTemplate = !hasGit || isTemplateUrl(origin);

// Checked before any destructive step: the first commit needs a git identity.
if (freshFromTemplate) {
  const email = run("git", ["config", "user.email"], { capture: true, allowFail: true }).out;
  const name = run("git", ["config", "user.name"], { capture: true, allowFail: true }).out;
  if (!email || !name) {
    fail(
      'Configure sua identidade no git antes de continuar:\n  git config --global user.name "Seu Nome"\n  git config --global user.email "voce@exemplo.com"',
    );
  }
}

/** Git pack files are read-only on Windows: make everything writable before removing. */
function removeDir(dir) {
  const walk = (p) => {
    try {
      chmodSync(p, 0o777);
    } catch {
      /* ignore */
    }
    if (statSync(p).isDirectory()) for (const entry of readdirSync(p)) walk(join(p, entry));
  };
  walk(dir);
  rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
}

const pkgPath = join(root, "package.json");
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));

let appName = pkg.displayName ?? "App Stack";
let slug = pkg.name;
let newRepo = "";

if (freshFromTemplate) {
  step("Novo projeto a partir do template");
  appName = opt("name") ?? (await ask("Nome do projeto (aparece na interface)", basename(root)));
  slug = slugify(appName);
  ok(`Identificador: ${slug}`);

  newRepo = opt("repo") ?? "";
  while (!newRepo) {
    newRepo = await ask("URL do repositório NOVO (ex.: https://github.com/voce/meu-projeto.git)");
    if (!newRepo && has("gh") && (await confirm(`Criar o repositório privado "${slug}" no GitHub com o gh?`, false))) {
      run("gh", ["repo", "create", slug, "--private"]);
      newRepo = run("gh", ["repo", "view", slug, "--json", "url", "-q", ".url"], { capture: true }).out + ".git";
    }
    if (!newRepo && yes) fail("Informe --repo <url> no modo --yes.");
  }
  if (isTemplateUrl(newRepo)) fail("Esse é o repositório do template. Informe um repositório novo.");

  step("Criando um histórico git novo");
  if (hasGit) removeDir(join(root, ".git"));
  run("git", ["init", "-b", "main"], { capture: true });
  run("git", ["remote", "add", "origin", newRepo]);
  run("git", ["remote", "add", "template", `https://github.com/${TEMPLATE_REPO}.git`]);
  run("git", ["remote", "set-url", "--push", "template", "DISABLED"]);
  ok(`origin   → ${newRepo}`);
  ok("template → somente leitura (push desativado)");

  pkg.name = slug;
  pkg.displayName = appName;
  pkg.version = "0.1.0";
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
  ok("package.json atualizado");
} else {
  step(`Preparando o ambiente de "${pkg.displayName ?? pkg.name}"`);
}

// ---------- 3. .env ----------
step("Variáveis de ambiente");
const envPath = join(root, ".env");
if (existsSync(envPath)) {
  ok(".env já existe (mantido)");
} else {
  const dbPort = await freePort(5432);
  const adminPass = password();
  const runtimePass = password();
  const db = slug.replace(/-/g, "_");
  const values = {
    COMPOSE_PROJECT_NAME: slug,
    POSTGRES_USER: "app_admin",
    POSTGRES_PASSWORD: adminPass,
    POSTGRES_DB: db,
    APP_DB_PASSWORD: runtimePass,
    DB_PORT: String(dbPort),
    DATABASE_URL: `postgres://app_runtime:${runtimePass}@localhost:${dbPort}/${db}`,
    DATABASE_ADMIN_URL: `postgres://app_admin:${adminPass}@localhost:${dbPort}/${db}`,
    NEXT_PUBLIC_APP_NAME: appName,
    BETTER_AUTH_SECRET: secret(),
    ENCRYPTION_KEY: secret(),
  };
  const env = readFileSync(join(root, ".env.example"), "utf8")
    .split(/\r?\n/)
    .map((line) => {
      const m = /^([A-Z0-9_]+)=/.exec(line);
      return m && m[1] in values ? `${m[1]}=${values[m[1]]}` : line;
    })
    .join("\n");
  writeFileSync(envPath, env);
  ok(`.env criado (Postgres na porta ${dbPort}, segredos gerados)`);
}

// ---------- 4. install + infra ----------
step("Instalando pacotes");
run("pnpm", ["install"]);

step("Subindo o Postgres + pgvector (Docker)");
run("docker", ["compose", "up", "-d", "--wait", "db"]);
ok("Banco pronto");

step("Aplicando migrações");
run("pnpm", ["db:migrate:prod"]);

if (!flag("skip-check")) {
  step("Validando (tipos, lint, formatação, testes)");
  run("pnpm", ["check"]);
}

if (await confirm("Instalar o navegador do Playwright para os testes e2e (~150 MB)?", false)) {
  run("pnpm", ["exec", "playwright", "install", "chromium"]);
}

// ---------- 5. first commit + push ----------
if (freshFromTemplate) {
  step("Primeiro commit");
  run("git", ["add", "-A"]);
  run("git", ["commit", "-q", "-m", `chore: start ${slug} from app-stack template`]);
  ok("Commit criado");

  if (!flag("no-push") && (await confirm(`Enviar para ${newRepo} agora?`))) {
    const pushed = run("git", ["push", "-u", "origin", "main"], { allowFail: true }).ok;
    if (pushed) ok("Enviado");
    else warn("Push falhou (repositório existe? você tem acesso?). Depois rode: git push -u origin main");
  }
}

rl.close();
console.log(`
${c.green(c.bold("Pronto!"))}

  pnpm dev:all     inicia web (http://localhost:3000) + worker
  pnpm check       tipos, lint, formatação e testes
  /design          referência visual dos componentes

Atualizações do template: git fetch template && git merge template/main --allow-unrelated-histories
(revise com cuidado; o template nunca recebe push deste projeto).
`);
