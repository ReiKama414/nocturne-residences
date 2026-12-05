import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5183, strictPort: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        // react: small, needed by the entry chunk (interface + loading screen)
        // webgl: three, R3F, drei, post-processing — only loaded by the lazy Experience chunk
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined
          if (/[\/]node_modules[\/](react|react-dom|scheduler|zustand)[\/]/.test(id)) return 'react'
          if (/[\/]node_modules[\/](three|@react-three|postprocessing|n8ao|camera-controls|three-stdlib|maath|@monogrid|troika-[^\/]+|its-fine|suspend-react)[\/]/.test(id)) return 'webgl'
          return undefined
        },
      },
    },
  },
})
