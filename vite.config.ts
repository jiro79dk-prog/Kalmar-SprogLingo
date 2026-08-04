import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [
      react(), 
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        manifest: {
          name: 'Kalmar: SprogLingo',
          short_name: 'Kalmar: SprogLingo',
          description: 'Lær sprog interaktivt',
          theme_color: '#4f46e5',
          icons: [
            {
              src: 'https://cdn-icons-png.flaticon.com/512/3898/3898082.png',
              sizes: '512x512',
              type: 'image/png'
            }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024
        }
      })
    ],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      // Client-side-only gates for the admin dashboard and the Denmark-only geo-block bypass.
      // See the comments next to their usage in AdminDashboard.tsx / GeoBlockedScreen.tsx —
      // these are NOT real security since anything defined here ends up in the shipped JS.
      'process.env.ADMIN_PASSWORD': JSON.stringify(env.ADMIN_PASSWORD),
      'process.env.GEO_BYPASS_PASSWORD': JSON.stringify(env.GEO_BYPASS_PASSWORD),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
