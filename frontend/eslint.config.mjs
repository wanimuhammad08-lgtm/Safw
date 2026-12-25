import js from "@eslint/js";
import globals from "globals";
import react from "eslint-plugin-react";
import hooks from "eslint-plugin-react-hooks";

export default [{
  files: ["src/**/*.{js,jsx}"],
  languageOptions: {
    parserOptions: { ecmaFeatures: { jsx: true } },
    globals: { ...globals.browser, ...globals.node },
  },
  plugins: { react, "react-hooks": hooks },
  rules: {
    ...js.configs.recommended.rules,
    "react/jsx-uses-vars": "error",
    "react/jsx-no-undef": "error",
    "react-hooks/rules-of-hooks": "error",
    "react-hooks/exhaustive-deps": "warn",
    "no-unused-vars": ["warn", { args: "none", caughtErrors: "none", varsIgnorePattern: "^React$" }],
  },
}, {
  files: ["src/**/*.test.{js,jsx}"],
  languageOptions: { globals: { ...globals.jest, vi: "readonly" } },
}];
