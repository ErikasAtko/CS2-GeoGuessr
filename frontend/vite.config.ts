import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  // Vitest reads this same file, so the tests build the React code exactly like the dev server does.
  test: {
    // jsdom is a browser simulated inside Node: components render into it without a real browser.
    environment: 'jsdom',
    // Tests live in tests/, next to src/ instead of inside it: src/ is what gets built and shipped.
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // main.tsx only mounts <App /> into the page; type-only files have no lines that run.
      exclude: ['src/main.tsx', 'src/types.ts', 'src/multiplayer/types.ts', 'src/mapChoice.ts'],
      // cobertura is the same format the backend's coverage uses, so ReportGenerator merges both into one report.
      reporter: ['text-summary', 'cobertura', 'html'],
      reportsDirectory: 'coverage',
    },
  },
})
