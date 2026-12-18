import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import storybook from 'eslint-plugin-storybook';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default [
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  ...storybook.configs['flat/recommended'],
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'no-console': 'error',
    },
  },
  {
    ignores: [
      '**/*.spec.*',
      '**/*.test.*',
      '**/.venv/**',
      'coverage/*',
      'eslint.config.js',
      'dist/*',
      'storybook-static/*',
      'vite.config.ts',
      'vitest.browser.config.ts',
      'vitest.config.ts',
      'vitest.setup.ts',
    ],
  },
];
