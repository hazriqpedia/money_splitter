import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { dataPlugin, dataFolderFor, localOnly, SECURITY_HEADERS } from './server/dataPlugin.ts'

const dataFolder = dataFolderFor(process.cwd())

export default defineConfig({
  plugins: [react(), tailwindcss(), localOnly(), dataPlugin()],
  server: {
    port: 5173,
    strictPort: true,
    // No other page, on this computer or elsewhere, may read what this server answers.
    cors: false,
    headers: SECURITY_HEADERS,
    fs: {
      // Replaces Vite's default list, so repeat its entries. The data folder is normally outside the
      // project, but nothing inside it should ever be served as a static file if it is not.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', ...(dataFolder ? [`${dataFolder}/**`] : [])],
    },
  },
  preview: {
    port: 4173,
    strictPort: true,
    cors: false,
    headers: SECURITY_HEADERS,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
  },
})
