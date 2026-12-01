import { expect, test } from "@playwright/test";

test("home and design system load", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/design");
  await expect(page.getByRole("heading", { name: "Design system" })).toBeVisible();
});

test("protected area redirects to sign-in", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fapp/);
});

test("sign up, sign out and sign in again", async ({ page }, testInfo) => {
  const email = `e2e-${testInfo.project.name}-${Date.now()}@app-stack.test`;
  const password = `E2e-${crypto.randomUUID()}`;

  await page.goto("/sign-up");
  await page.getByLabel("Nome").fill("Pessoa de Teste");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/app$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Olá, Pessoa" })).toBeVisible();

  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto("/app");
  await expect(page).toHaveURL(/\/sign-in/);

  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Pessoa" })).toBeVisible({ timeout: 30_000 });
});

test("wrong password shows a generic message", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("E-mail").fill("ninguem@app-stack.test");
  await page.getByLabel("Senha").fill("senha-errada-123");
  await page.getByRole("button", { name: "Entrar" }).click();
  // Same message for unknown e-mail and wrong password. (Not getByRole("alert"): Next's route announcer is one too.)
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
});
