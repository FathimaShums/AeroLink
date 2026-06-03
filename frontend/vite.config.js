import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    proxy: {
      '/api/auth': {
        target: 'http://auth-service:3001',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/auth/, '/auth'),
      },
      '/api/flights': {
        target: 'http://flight-service:3002',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/flights/, '/flights'),
      },
      '/api/bookings': {
        target: 'http://booking-service:3003',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/bookings/, '/bookings'),
      },
      '/api/checkin': {
        target: 'http://checkin-service:3005',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/checkin/, '/checkin'),
      },
      '/api/baggage': {
        target: 'http://baggage-service:3006',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/baggage/, '/baggage'),
      },
    },
  },
})
