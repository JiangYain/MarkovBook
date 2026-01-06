import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { fileURLToPath } from 'url'

// 在 ESM 环境下获取 __dirname
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: [
      // CSS 子路径需要显式映射，否则会被解析为 vendor/excalidraw/index.css（不存在）
      { find: '@excalidraw/excalidraw/index.css', replacement: path.resolve(__dirname, 'vendor/excalidraw/dist/prod/index.css') },
      // 其余从包根导入的解析交给 package.json exports 处理
      { find: '@excalidraw/excalidraw', replacement: path.resolve(__dirname, 'vendor/excalidraw') },
    ],
  },
  server: {
    port: 53210
  },
  optimizeDeps: {
    exclude: [
      'vendor/excalidraw-upstream'
    ]
  },
  build: {
    rollupOptions: {
      external: [
        'virtual:pwa-register',
        '@sentry/browser',
        'callsites',
        '@excalidraw/common',
        '@excalidraw/element',
        'firebase/storage',
        'firebase/app',
        'firebase/firestore',
        'i18next-browser-languagedetector',
        'idb-keyval',
        '@excalidraw/math',
        '@excalidraw/math/curve',
        'socket.io-client'
      ]
    }
  }
})