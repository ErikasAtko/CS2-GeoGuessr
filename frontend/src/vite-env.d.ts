/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Where the backend runs, without a trailing slash. Set in .env.development. */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
