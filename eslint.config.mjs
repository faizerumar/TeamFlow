
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Ignore generated files and historical dashboard backups.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",

    // Historical dashboard backups (keep these files in Git).
    "app/lesson2/page.backup.tsx",
    "app/lesson2/page.before-api-backup.tsx",
    "app/lesson2/page.stage3.backup.tsx",
    "app/lesson2/page.stage4.backup.tsx",
    "app/lesson2/page.stage5-sorting.backup.tsx",
    "app/lesson2/page.stage5-ux.backup.tsx",
  ]),
]);

export default eslintConfig;
