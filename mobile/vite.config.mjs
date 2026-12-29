import { defineConfig, loadEnv } from 'vite';
const extensions = ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.js', '.jsx', '.json'];
export default defineConfig(({ mode }) => ({
  publicDir: 'assets',
  resolve: {
    alias: [
      { find: /^react-native$/, replacement: 'react-native-web' },
      { find: 'lucide-react-native', replacement: 'lucide-react' },
    ],
    extensions,
  },
  optimizeDeps: { rolldownOptions: { resolve: { extensions } } },
  define: {
    global: 'globalThis',
    __DEV__: mode === 'development',
    'process.env.LOOPIFY_WEB_ORIGIN': JSON.stringify(
      loadEnv(mode, process.cwd(), 'LOOPIFY_').LOOPIFY_WEB_ORIGIN || '',
    ),
    'process.env.LOOPIFY_API_URL': JSON.stringify(
      loadEnv(mode, process.cwd(), 'LOOPIFY_').LOOPIFY_API_URL || '',
    ),
  },
}));
