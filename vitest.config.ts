import { defineConfig } from 'vitest/config';

// La API solo corre sus propios tests; el frontend (web/) tiene su configuración aparte.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
