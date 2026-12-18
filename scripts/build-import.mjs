import {build} from 'esbuild';
import {copyFile} from 'node:fs/promises';
await build({entryPoints:['client/import-worker.js'],bundle:true,platform:'browser',format:'esm',outfile:'public/import-worker.js',minify:true,legalComments:'eof'});
await copyFile('node_modules/pdfjs-dist/build/pdf.worker.mjs','public/pdf.worker.mjs');
