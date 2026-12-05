import { createApiVitestConfig } from './vitest.shared.js';

export default createApiVitestConfig({
  include: ['src/**/*.integration.spec.ts'],
  testTimeout: 30000,
  fileParallelism: false,
});
