import { createApiVitestConfig } from './vitest.shared.js';

export default createApiVitestConfig({
  include: ['src/**/*.spec.ts'],
  exclude: ['src/**/*.smoke.spec.ts', 'src/**/*.integration.spec.ts'],
});
