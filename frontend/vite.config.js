import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'FOODWISE_')
  return {
    // "vite build --mode pages" is for https://charanaatukuri.github.io/FoodWise-AI/
    base: mode === 'pages' ? '/FoodWise-AI/' : '/',
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy: { '/api': env.FOODWISE_BACKEND_URL || 'http://127.0.0.1:8080' },
    },
  }
})
