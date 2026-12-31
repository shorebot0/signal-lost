import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // GitHub Pages serves this project from /signal-lost/.
  base: '/signal-lost/',
  plugins: [react()],
})
