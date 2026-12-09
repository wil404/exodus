import js from '@eslint/js';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['dist', '.tools', '.npm-cache', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...ts.configs.recommended,
);