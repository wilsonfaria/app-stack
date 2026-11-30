import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    rules: {
      // any needs a written justification: // eslint-disable-next-line ... -- reason
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "no-console": ["warn", { allow: ["warn", "error"] }],

      // Modular monolith boundaries: use a module's public entry points only.
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/modules/*/*",
                "!@/modules/*/actions",
                "!@/modules/*/validation",
                "!@/modules/*/components",
                "!@/modules/*/jobs",
              ],
              message:
                "Import from the module's public API: @/modules/<name>, /actions, /validation, /components or /jobs (worker).",
            },
          ],
        },
      ],

      "no-restricted-syntax": [
        "error",
        {
          // Parameterized queries only (security checklist #13).
          selector: "MemberExpression[object.name='sql'][property.name='raw']",
          message: "sql.raw() bypasses parameterization. Use the sql`` template or the query builder.",
        },
        {
          selector: "MemberExpression[object.name='process'][property.name='env']",
          message: "Read environment variables through env from @/lib/env (validated, server-only).",
        },
      ],
    },
  },
  {
    // Files allowed to read process.env directly.
    files: [
      "src/lib/env.ts",
      "src/lib/logger.ts",
      "src/lib/db/migrate.ts",
      "next.config.ts",
      "drizzle.config.ts",
      "playwright.config.ts",
      "vitest.config.ts",
      "scripts/**",
      "tests/**",
      "e2e/**",
      // NEXT_PUBLIC_* values inlined at build time in client/static components:
      "src/app/layout.tsx",
      "src/app/page.tsx",
      "src/app/(auth)/layout.tsx",
      "src/app/(app)/app/layout.tsx",
      "src/components/turnstile.tsx",
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "MemberExpression[object.name='sql'][property.name='raw']",
          message: "sql.raw() bypasses parameterization. Use the sql`` template or the query builder.",
        },
      ],
    },
  },
  {
    // Inside a module, its own files are imported with relative paths. Tests may reach internals.
    files: ["src/modules/**", "tests/**"],
    rules: { "no-restricted-imports": "off" },
  },
  {
    files: ["scripts/**", "src/worker/**", "src/lib/db/migrate.ts"],
    rules: { "no-console": "off" },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "drizzle/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
