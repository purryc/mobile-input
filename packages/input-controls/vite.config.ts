import {webSearchDev} from './scripts/web-search-dev';
import {defineConfig} from 'vite';
export default defineConfig({plugins:[{name:'local-web-search',configureServer(server){server.middlewares.use(webSearchDev);}}],base:'./',resolve:{dedupe:['react','react-dom','lucide-react']},build:{outDir:'dist',rollupOptions:{input:{main:'index.html',compact:'compact.html'}}}});
