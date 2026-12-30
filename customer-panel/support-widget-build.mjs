import { build } from 'esbuild';
import path from 'node:path';

await build({
  entryPoints: ['support-widget.jsx'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: true,
  target: ['es2020'],
  outfile: path.join('dist', 'support-widget.js'),
  assetNames: 'assets/[name]-[hash]',
  loader: { '.woff2': 'file' },
  jsx: 'automatic',
  logLevel: 'info'
});

console.log('React support launcher bundled for Cloudflare Pages.');
