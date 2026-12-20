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
  {
    // Buttons, fields and messages come from components/ui (shadcn/ui), not hand-written classes.
    files: ["app/**/*.tsx", "components/**/*.tsx"],
    ignores: ["components/ui/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='role'] > Literal[value=/^(alert|status)$/]",
          message: "Use <Alert> from @/components/ui/alert (pass `bare` to keep your own styling).",
        },
        {
          selector:
            "JSXAttribute[name.name='className'] Literal[value=/(^|\\s)(btn|btn-[a-z]+|icon-btn|field|hint)(\\s|$)/]",
          message: "Use <Button>, <ButtonLink> or the Field components from @/components/ui.",
        },
        {
          selector:
            "JSXAttribute[name.name='className'] TemplateElement[value.raw=/(^|\\s)(btn|btn-[a-z]+|icon-btn|field|hint)(\\s|$)/]",
          message: "Use <Button>, <ButtonLink> or the Field components from @/components/ui.",
        },
      ],
    },
  },
];

export default eslintConfig;
