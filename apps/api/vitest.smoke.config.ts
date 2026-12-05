import { createApiVitestConfig } from './vitest.shared.js';

export default createApiVitestConfig({
  include: ['src/**/*.smoke.spec.ts'],
  testTimeout: 10000,
});
