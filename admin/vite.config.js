import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig(({ command }) => {
  // Garante build de produção mesmo com NODE_ENV=development no shell
  // (gerava bundles de dev em produção: jsxDEV, PROD=false).
  if (command === 'build') process.env.NODE_ENV = 'production'

  return {
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        // Bibliotecas em ficheiros próprios (ficam em cache entre deploys).
        manualChunks(id) {
          if (/node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id)) return 'react'
          if (/node_modules[\\/](recharts|d3-[a-z-]+|victory-vendor|lodash|recharts-scale|react-smooth|decimal\.js-light|eventemitter3|internmap)[\\/]/.test(id)) return 'graficos'
        },
      },
    },
  },
  server: {
    port: 5175,
    proxy: {
      '/api': 'http://localhost:5200',
    },
  },
  }
})
