import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  // GitHub Pages serves the site at /studio/ (the repo name), not at /.
  // Builds use that path; the dev server stays at /.
  base: process.env.GITHUB_PAGES ? '/studio/' : '/',
})
