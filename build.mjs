import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const {buildSync} = require('esbuild');
const {outputFiles:[{text}]} = buildSync({
  entryPoints:['app.js'],bundle:true,write:false,format:'iife',target:'es2020',
  loader:{'.png':'dataurl','.jpg':'dataurl'},minify:true,legalComments:'inline',charset:'utf8'
});
const read = file => readFileSync(file,'utf8');
const styles = ['base.css','globe.css','ai.css','earth.css'].map(read).join('\n');
const html = read('shell.html')
  .replace('/* CSS */',()=>styles)
  .replace('/* JS */',()=>text.replaceAll(/<\/script/gi,'<\\/script'))
  .replace('<!-- MIT -->',()=>read('vendor/THREE-LICENSE.txt'));
writeFileSync('NEON.html.tmp',html);
renameSync('NEON.html.tmp','NEON.html');
console.log('NEON.html',Buffer.byteLength(html),'bytes',createHash('sha256').update(html).digest('hex'));
