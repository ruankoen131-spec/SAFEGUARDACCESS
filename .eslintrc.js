module.exports = {
  root: true,
  parser: "@typescript-eslint/parser", // Use TypeScript parser
  parserOptions: {
    ecmaVersion: 2020,
    sourceType: "module",
    ecmaFeatures: {
      jsx: true,
    },
  },
  env: {
    browser: true,
    es2021: true,
    node: true,
  },
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended", // TypeScript recommended rules
    "next/core-web-vitals", // Next.js specific rules
    "plugin:react/recommended",
  ],
  plugins: ["@typescript-eslint", "react"],
  rules: {
    // Add or override rules here if needed
    "@typescript-eslint/no-unused-vars": ["warn"],
    "react/react-in-jsx-scope": "off", // Not required in Next.js 13+
  },
  ignorePatterns: [".next/", "node_modules/"], // Optional directories to ignore
  settings: {
    react: {
      version: "detect",
    },
  },
};
