import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // The last two folders hold components copied from shadcn/ui and React Bits, kept close to source.
  { ignores: ['**/dist', 'client/src/components/ui', 'client/src/components/react-bits'] },
  js.configs.recommended,
  tseslint.configs.strict,
  {
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  { files: ['server/**/*.ts'], languageOptions: { globals: globals.node } },
  {
    files: ['client/**/*.{ts,tsx}', 'client/public/*.js'],
    languageOptions: { globals: globals.browser },
    ...reactHooks.configs.flat['recommended-latest'],
  },
);
