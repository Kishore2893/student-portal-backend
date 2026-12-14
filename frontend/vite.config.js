import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Automatically generate the IST build date (e.g., 14-Dec-2026) whenever built
const getBuildDate = () => {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const day = String(ist.getUTCDate()).padStart(2, '0')
  const month = months[ist.getUTCMonth()]
  const year = ist.getUTCFullYear()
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
