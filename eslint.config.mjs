import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";

const config = [
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    ignores: [".next/**", ".next-preview/**", ".next-cf/**", ".cloudflare/**", "dist/**", "node_modules/**", "out/**", "playwright-report/**", "test-results/**", "next-env.d.ts", "public/sw.js"],
  },
];
export default config;
