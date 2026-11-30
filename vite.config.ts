import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1' },
  resolve: { alias: { '@': '/src' } },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          tone: ['tone'],
          midi: ['@tonejs/midi'],
          react: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
})
