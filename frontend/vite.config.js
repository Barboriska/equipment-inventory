import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 8089,
    host: true, // Разрешаем подключения с любых адресов
    // Proxy ОТКЛЮЧЕН для производительности - прямое подключение к backend
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom', 'axios', '@tanstack/react-query'],
  },
  build: {
    // Уменьшаем размер бандла
    minify: 'esbuild',
    // Code splitting
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          http: ['axios'],
          query: ['@tanstack/react-query'],
        },
      },
    },
    // Ограничение размера чанка
    chunkSizeWarningLimit: 500,
    // Target для старых браузеров
    target: 'es2015',
    // Включаем sourcemap только для development
    sourcemap: false,
    // Кэширование ассетов
    assetsDir: 'assets',
    assetsInlineLimit: 4096, // 4kb
  },
  // Оптимизация для production
  esbuild: {
    drop: ['console', 'debugger'],
  },
})
