import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  // Os testes dividem o mesmo banco, então rodam um arquivo por vez.
  test: { fileParallelism: false },
});
