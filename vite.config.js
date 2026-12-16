import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
// Keep the browser-facing Host so the API can validate Origin for LAN clients.
const localProxy=()=>({target:'http://127.0.0.1:3001',changeOrigin:false});
export default defineConfig(({mode})=>({plugins:[react()],cacheDir:'.cache/vite',publicDir:mode==='offline'?'.cache/offline-public':'public',server:{proxy:{'/api':localProxy(),'/media':localProxy()}}}));
