import { defineConfig } from 'vite'
const apiPort = process.env.UNSEEN_API_PORT || '8080'
const proxy = { '/api': {target:'http://127.0.0.1:'+apiPort,timeout:360000,proxyTimeout:360000} }
export default defineConfig({server:{proxy},preview:{proxy},esbuild:{jsx:'automatic'}})
