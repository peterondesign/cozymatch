import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = { ...process.env, ...loadEnv(mode, process.cwd(), '') }
  const supabaseUrl = (
    env.VITE_SUPABASE_URL
    || env.SUPABASE_URL
    || env.NEXT_PUBLIC_SUPABASE_URL
    || ''
  ).trim()
  const supabaseAnonKey = (
    env.VITE_SUPABASE_ANON_KEY
    || env.SUPABASE_ANON_KEY
    || env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    || env.VITE_SUPABASE_PUBLISHABLE_KEY
    || env.SUPABASE_PUBLISHABLE_KEY
    || ''
  ).trim()

  return {
    plugins: [react()],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/three/')) return 'vendor-three'
            if (id.includes('node_modules/@react-three/') || id.includes('node_modules/postprocessing/')) return 'vendor-r3f'
            if (id.includes('node_modules/@supabase/')) return 'vendor-supabase'
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) return 'vendor-react'
          },
        },
      },
    },
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(supabaseAnonKey),
    },
  }
})
