import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

const MISSING_API_URL =
  'VITE_API_URL is not set. Set it to the backend address, as an environment variable or in frontend/.env.production.local, before building.'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === 'build' && !loadEnv(mode, import.meta.dirname, 'VITE_').VITE_API_URL) throw new Error(MISSING_API_URL)
  return {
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
      // Tests run in "test" mode, which skips .env.development; they use the same backend address as the dev server.
      env: loadEnv('development', import.meta.dirname, 'VITE_'),
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        // main.tsx only mounts <App /> into the page; type-only files have no lines that run.
        exclude: ['src/main.tsx', 'src/types.ts', 'src/multiplayer/types.ts'],
        // cobertura is the same format the backend's coverage uses, so ReportGenerator merges both into one report.
        reporter: ['text-summary', 'cobertura', 'html'],
        reportsDirectory: 'coverage',
      },
    },
  }
})
