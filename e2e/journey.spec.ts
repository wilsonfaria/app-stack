import { expect, test } from "@playwright/test";

test("home and design system load", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/design");
  await expect(page.getByRole("heading", { name: "Design system" })).toBeVisible();
});

test("protected area redirects to sign-in", async ({ page }) => {
  await page.goto("/app/documents");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fapp%2Fdocuments/);
});

test("sign up, create a document and see it indexed", async ({ page }, testInfo) => {
  const email = `e2e-${testInfo.project.name}-${Date.now()}@app-stack.test`;

  await page.goto("/sign-up");
  await page.getByLabel("Nome").fill("Pessoa de Teste");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(`E2e-${crypto.randomUUID()}`);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/app$/, { timeout: 30_000 });

  await page.goto("/app/documents");
  await expect(page.getByText("Nenhum documento ainda")).toBeVisible();

  await page.getByLabel("Título").fill("Manual de atendimento");
  await page
    .getByLabel("Conteúdo")
    .fill("O atendimento deve responder em até dois dias úteis e registrar cada solicitação no sistema.");
  await page.getByRole("button", { name: "Salvar e indexar" }).click();

  const row = page.getByRole("row", { name: /Manual de atendimento/ });
  await expect(row).toBeVisible();
  // The worker picks the job up and marks it ready.
  await expect(async () => {
    await page.reload();
    await expect(page.getByRole("row", { name: /Manual de atendimento/ }).getByText("Pronto")).toBeVisible();
  }).toPass({ timeout: 30_000 });
});
