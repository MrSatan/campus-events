import { createApiVitestConfig } from './vitest.shared.js';

export default createApiVitestConfig({
  include: ['src/**/*.smoke.spec.ts'],
  setupFiles: ['./src/test/setup-env.ts'],
  testTimeout: 10000,
});
