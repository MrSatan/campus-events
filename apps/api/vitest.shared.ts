import swc from 'unplugin-swc';
import { defineConfig, type ViteUserConfig } from 'vitest/config';

/**
 * Shared Vitest configuration builder ensuring SWC emits NestJS decorator metadata.
 */
export function createApiVitestConfig(test: NonNullable<ViteUserConfig['test']>) {
  return defineConfig({
    resolve: {
      conditions: ['development'],
    },
    test: {
      environment: 'node',
      ...test,
    },
    plugins: [
      swc.vite({
        module: { type: 'es6' },
      }),
    ],
  });
}
