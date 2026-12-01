export default {
  '*.{js,mjs,cjs,ts,tsx,json,jsonc,md,mdx,yml,yaml,css,html}': 'prettier --write --ignore-unknown',
  'apps/{api-gateway,users-service,posts-service}/**/*.ts':
    'oxlint --type-aware --deny-warnings --report-unused-disable-directives --fix',
  'packages/contracts/**/*.ts':
    'oxlint --type-aware --deny-warnings --report-unused-disable-directives --fix',
  'apps/web/**/*.{ts,tsx}': 'eslint --fix',
};
