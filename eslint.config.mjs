import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      ".next-check/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "public/maplibre/**",
    ],
  },
  {
    // shadcn/ui components arrive with lucide icons; the app draws its own (components/ui/Icon.tsx).
    // After each `npx shadcn add`, swap them for <Icon>.
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: [{ name: "lucide-react", message: "Use <Icon> from @/components/ui/Icon instead." }] },
      ],
    },
  },
];

export default eslintConfig;
