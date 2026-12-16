import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({mode})=>({plugins:[react()],cacheDir:'.cache/vite',publicDir:mode==='offline'?'.cache/offline-public':'public',server:{proxy:{'/api':'http://127.0.0.1:3001','/media':'http://127.0.0.1:3001'}}}));
