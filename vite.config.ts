import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { dataPlugin, dataFolderFor } from './server/dataPlugin.ts'

const dataFolder = dataFolderFor(process.cwd())

export default defineConfig({
  plugins: [react(), tailwindcss(), dataPlugin()],
  server: {
    port: 5173,
    strictPort: true,
    fs: {
      // Replaces Vite's default list, so repeat its entries. The data folder is normally outside the
      // project, but nothing inside it should ever be served as a static file if it is not.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', ...(dataFolder ? [`${dataFolder}/**`] : [])],
    },
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
  },
})
