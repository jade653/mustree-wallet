// @ts-check
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Network and persistent-storage APIs are not allowed anywhere in the UI shell. */
const NO_NETWORK_OR_STORAGE = [
  { name: 'fetch', message: 'UI shell must not make network requests.' },
  { name: 'XMLHttpRequest', message: 'UI shell must not make network requests.' },
  { name: 'WebSocket', message: 'UI shell must not make network requests.' },
  { name: 'EventSource', message: 'UI shell must not make network requests.' },
  { name: 'localStorage', message: 'Do not persist user input in localStorage.' },
  { name: 'sessionStorage', message: 'Do not persist user input in sessionStorage.' },
  { name: 'indexedDB', message: 'Do not persist user input in IndexedDB.' },
];

/** Extension APIs live only in src/platform (and the background entrypoint). */
const NO_EXTENSION_API = [
  { name: 'chrome', message: 'Use src/platform instead of chrome.* in UI code.' },
  { name: 'browser', message: 'Use src/platform instead of browser.* in UI code.' },
];

export default defineConfig(
  { ignores: ['.output/**', '.wxt/**', 'node_modules/**', 'docs/**', 'wallet-core/**'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'no-console': 'error',
      'no-restricted-globals': ['error', ...NO_NETWORK_OR_STORAGE],
      'no-restricted-properties': [
        'error',
        { object: 'navigator', property: 'sendBeacon', message: 'No network requests.' },
        { object: 'window', property: 'fetch', message: 'No network requests.' },
        { object: 'window', property: 'localStorage', message: 'No localStorage.' },
      ],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/platform/**', 'src/entrypoints/background.ts'],
    rules: {
      'no-restricted-globals': ['error', ...NO_NETWORK_OR_STORAGE, ...NO_EXTENSION_API],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['wxt/browser', 'wxt/browser/*', '#imports', 'webextension-polyfill'],
              message: 'Extension APIs are only allowed in src/platform.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.{js,mjs,cjs}', 'eslint.config.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { 'no-console': 'off', '@typescript-eslint/no-require-imports': 'off' },
  },
);
