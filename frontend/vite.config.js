import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Automatically generate the build date (e.g., 28-Nov-2026) whenever built
const getBuildDate = () => {
  const d = new Date()
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const day = String(d.getDate()).padStart(2, '0')
  const month = months[d.getMonth()]
  const year = d.getFullYear()
  return `${day}-${month}-${year}`
}

const buildDate = getBuildDate()

// https://vitejs.dev
export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.VITE_BUILD_DATE': JSON.stringify(buildDate)
  },
  build: {
    sourcemap: false
  },
  server: {
    proxy: {
      '/api': {
        target: 'https://student-portal-backend-e8wc.onrender.com', // ఇక్కడ 8080 స్థానంలో 5000 కి మార్చబడింది
        changeOrigin: true,
        secure: false,
      }
    }
  }
})
