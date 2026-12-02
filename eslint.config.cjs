const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  { ignores: ['helix-importer-ui/**', 'scripts/__dropins__/**', 'scripts/acdl/**', 'scripts/commerce-events-*.js', 'tools/!(plugins)/**', '.skills/**', '**/*.min.js', '.eslintrc.js', 'eslint.config.cjs', 'plugins/**'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser,
    },
    rules: {
      'linebreak-style': ['error', 'unix'],
      'no-param-reassign': [2, { props: false }],
      'no-unused-vars': ['error', { caughtErrors: 'none' }],
    },
  },
  // Adobe Commerce drop-in code (ported from aem-boilerplate-commerce)
  {
    files: [
      'blocks/commerce-*/**/*.js', 'blocks/product-*/**/*.js', 'blocks/widget/**/*.js',
      'blocks/enrichment/**/*.js', 'blocks/targeted-block/**/*.js',
      'scripts/commerce.js', 'scripts/initializers/**/*.js', 'scripts/components/**/*.js',
    ],
    // source files carry upstream `eslint-disable import/*` comments; stub the plugin so they resolve
    plugins: { import: { rules: { 'no-unresolved': { create: () => ({}) }, 'no-cycle': { create: () => ({}) } } } },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
      // drop-in containers are mounted for their side effects and kept in `_`-prefixed variables
      'no-unused-vars': ['error', { caughtErrors: 'none', varsIgnorePattern: '^_', argsIgnorePattern: '^_' }],
      'no-constant-binary-expression': 'off',
    },
  },
  // build-time Node script that vendors @dropins/* into scripts/__dropins__
  {
    files: ['postinstall.js'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
];
