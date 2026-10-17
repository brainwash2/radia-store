import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts']),
  {
    rules: {
      // Step 1 exception: pre-existing hydration guards from the Bolt prototype.
      // These are legitimate mounted-flag / route-change / localStorage-on-mount
      // patterns. Refactoring them is a behavioral change and is deferred
      // (Step 3 or Step 9). Revisit when refactoring these components.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
]);

export default eslintConfig;
