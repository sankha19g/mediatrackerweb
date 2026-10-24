import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const malClientId = env.VITE_MAL_CLIENT_ID || process.env.VITE_MAL_CLIENT_ID || ''

  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    server: {
      proxy: {
        // Official MyAnimeList API v2 Proxy (Client ID Only)
        '/api/mal/v2': {
          target: 'https://api.myanimelist.net/v2',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api\/mal\/v2/, ''),
          headers: {
            'X-MAL-CLIENT-ID': malClientId
          },
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq, req) => {
              const clientId = req.headers['x-mal-client-id'] || malClientId
              if (clientId) {
                proxyReq.setHeader('X-MAL-CLIENT-ID', clientId)
              }
            })
          }
        },
        '/api/mal': {
          target: 'https://myanimelist.net',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api\/mal/, ''),
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            'Referer': 'https://myanimelist.net',
            'Origin': 'https://myanimelist.net',
            'Accept': 'application/json, text/javascript, */*; q=0.01',
            'X-Requested-With': 'XMLHttpRequest'
          }
        },
        '/api/jikan': {
          target: 'https://api.jikan.moe/v4',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api\/jikan/, '')
        }
      }
    },
    preview: {
      proxy: {
        // Official MyAnimeList API v2 Proxy (Client ID Only)
        '/api/mal/v2': {
          target: 'https://api.myanimelist.net/v2',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api\/mal\/v2/, ''),
          headers: {
            'X-MAL-CLIENT-ID': malClientId
          },
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq, req) => {
              const clientId = req.headers['x-mal-client-id'] || malClientId
              if (clientId) {
                proxyReq.setHeader('X-MAL-CLIENT-ID', clientId)
              }
            })
          }
        },
        '/api/mal': {
          target: 'https://myanimelist.net',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api\/mal/, ''),
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            'Referer': 'https://myanimelist.net',
            'Origin': 'https://myanimelist.net',
            'Accept': 'application/json, text/javascript, */*; q=0.01',
            'X-Requested-With': 'XMLHttpRequest'
          }
        },
        '/api/jikan': {
          target: 'https://api.jikan.moe/v4',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api\/jikan/, '')
        }
      }
    }
  }
})
