import js from "@eslint/js";
import tseslint from "typescript-eslint";
import nextPlugin from "@next/eslint-plugin-next";
import boundaries from "eslint-plugin-boundaries";

const MODULE_LAYERS = ["domain", "application", "infrastructure", "ui"];

export default tseslint.config(
  { ignores: [".next/**", ".next-build/**", "node_modules/**", "drizzle/**", "next-env.d.ts"] },
  {
    // Config files run in Node, not in the browser or a bundle.
    files: ["*.mjs", "*.ts", "drizzle.config.ts"],
    languageOptions: { globals: { process: "readonly", console: "readonly" } }
  },
  {
    // The service worker runs in its own global scope, not the page's.
    files: ["public/sw.js"],
    languageOptions: {
      globals: {
        self: "readonly",
        caches: "readonly",
        clients: "readonly",
        fetch: "readonly",
        Response: "readonly"
      }
    }
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: { "@next/next": nextPlugin },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules
    }
  },
  {
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: "Inject a Clock instead of reading the wall clock directly."
        }
      ]
    }
  },
  {
    files: ["src/**/*.{ts,tsx}", "app/**/*.{ts,tsx}"],
    plugins: { boundaries },
    settings: {
      "boundaries/elements": [
        { type: "app", pattern: "app/**" },
        { type: "ui-kit", pattern: "src/ui/**" },
        { type: "i18n", pattern: "src/i18n/**" },
        {
          type: "module",
          pattern: "src/modules/*/**",
          capture: ["module"]
        }
      ],
      "boundaries/include": ["src/**/*", "app/**/*"]
    },
    rules: {
      // A module's internals are private; cross-module imports go through its index.
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/modules/*/domain/*",
                "@/modules/*/application/*",
                "@/modules/*/infrastructure/*",
                "@/modules/*/ui/*",
                "../*/domain/*",
                "../*/application/*",
                "../*/infrastructure/*",
                "../*/ui/*",
                // Tables reference each other by foreign key; the database is one
                // physical layer even though the modules above it are not.
                "!@/modules/*/infrastructure/schema",
                // A module has two public entries: its logic and its components.
                "!@/modules/*/ui",
                // A module may expose server-rendered UI separately, so a client
                // component importing "./ui" never pulls server-only code in.
                "!@/modules/*/ui/server"
              ],
              message:
                "Import a module through its public index (@/modules/<name>), never reach into its layers."
            }
          ]
        }
      ]
    }
  },
  {
    // The design system is a leaf: it may not depend on any business module.
    files: ["src/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/modules/*"],
              message: "src/ui is a leaf layer and must not depend on business modules."
            }
          ]
        }
      ]
    }
  },
  {
    // Domain layers stay free of framework and I/O concerns.
    files: ["src/modules/*/domain/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "next",
                "next/*",
                "react",
                "react-dom",
                "drizzle-orm",
                "drizzle-orm/*",
                "postgres"
              ],
              message: "Domain code must not import framework, ORM, or driver packages."
            }
          ]
        }
      ]
    }
  },
  {
    files: ["**/*.test.{ts,tsx}", "tests/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": "off",
      "no-restricted-syntax": "off"
    }
  }
);

export { MODULE_LAYERS };
