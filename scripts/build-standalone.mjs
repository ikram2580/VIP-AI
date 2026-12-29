import fs from 'fs';
import path from 'path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const distAssetsDir = path.join(distDir, 'assets');
const outPath = path.join(root, 'public', 'downloads', 'hgnice-standalone.txt');
const distOutPath = path.join(distDir, 'downloads', 'hgnice-standalone.txt');

const MIME_MAP = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json',
};

const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const jsMatch = indexHtml.match(/src="\.?\/?(assets\/[^"]+\.js)"/);
const cssMatch = indexHtml.match(/href="\.?\/?(assets\/[^"]+\.css)"/);
if (!jsMatch || !cssMatch) {
  throw new Error('Could not locate built JS/CSS bundles in dist/index.html');
}

const mainJsRel = jsMatch[1];
const mainCssRel = cssMatch[1];
const mainJs = fs.readFileSync(path.join(distDir, mainJsRel), 'utf8');
const mainCss = fs.readFileSync(path.join(distDir, mainCssRel), 'utf8');

// Collect all assets under dist/assets except aistudio and the inlined JS/CSS bundles
const assetMap = {};
const skipSet = new Set([path.basename(mainJsRel), path.basename(mainCssRel)]);

function walk(dir, relPrefix = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'aistudio') continue;
    const full = path.join(dir, entry.name);
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      walk(full, rel);
      continue;
    }
    if (relPrefix === '' && skipSet.has(entry.name)) continue;
    const ext = path.extname(entry.name).toLowerCase();
    const mime = MIME_MAP[ext];
    if (!mime) continue;
    // Skip very large non-essential binaries if any (> 3MB)
    const stat = fs.statSync(full);
    if (stat.size > 3 * 1024 * 1024) continue;
    const b64 = fs.readFileSync(full).toString('base64');
    assetMap[`/assets/${rel}`] = `data:${mime};base64,${b64}`;
  }
}

walk(distAssetsDir);

const safeCss = mainCss.replace(/<\/style/gi, '<\\/style');
const safeJs = mainJs
  .replace(
    /new URL\("([^"]+)",\s*import\.meta\.url\)\.href/g,
    (_, file) => `window.__HG_RESOLVE_ASSET__("/assets/${file}")`
  )
  .replace(/<\/script/gi, '<\\/script');

// Build asset map JSON cleanly
const assetMapJson = JSON.stringify(assetMap);

const shim = `window.__HGNICE_IS_STANDALONE__=true;(function(){var M=${assetMapJson};window.__HG_ASSET_MAP__=M;function norm(u){if(!u||typeof u!=='string')return u;if(u.indexOf('data:')===0||u.indexOf('blob:')===0||u.indexOf('http://')===0||u.indexOf('https://')===0)return u;var c=u.split('?')[0].split('#')[0];if(c.indexOf('./')===0)c=c.slice(1);if(c[0]!=='/')c='/'+c;return M[c]||u;}window.__HG_RESOLVE_ASSET__=norm;var imgDesc=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');if(imgDesc&&imgDesc.set){Object.defineProperty(HTMLImageElement.prototype,'src',{configurable:true,enumerable:true,get:function(){return imgDesc.get.call(this);},set:function(v){return imgDesc.set.call(this,norm(v));}});}var origSetAttr=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){if(typeof v==='string'&&v.indexOf('data:')!==0&&v.indexOf('http')!==0){if((n==='src'||n==='href')&&(this.tagName==='IMG'||this.tagName==='VIDEO'||this.tagName==='AUDIO'||this.tagName==='SOURCE'))v=norm(v);else if(n==='poster'&&this.tagName==='VIDEO')v=norm(v);}return origSetAttr.call(this,n,v);};var OrigAudio=window.Audio;if(OrigAudio){var PatchedAudio=function(src){return new OrigAudio(src?norm(src):undefined);};PatchedAudio.prototype=OrigAudio.prototype;window.Audio=PatchedAudio;}if(window.HTMLMediaElement){var mDesc=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');if(mDesc&&mDesc.set){Object.defineProperty(HTMLMediaElement.prototype,'src',{configurable:true,enumerable:true,get:function(){return mDesc.get.call(this);},set:function(v){return mDesc.set.call(this,norm(v));}});}}if(window.HTMLVideoElement){var pDesc=Object.getOwnPropertyDescriptor(HTMLVideoElement.prototype,'poster');if(pDesc&&pDesc.set){Object.defineProperty(HTMLVideoElement.prototype,'poster',{configurable:true,enumerable:true,get:function(){return pDesc.get.call(this);},set:function(v){return pDesc.set.call(this,norm(v));}});}}var origFetch=window.fetch;if(origFetch){window.fetch=function(input,init){if(typeof input==='string'&&input.indexOf('http')!==0){var r=norm(input);if(r!==input)return origFetch(r,init);}return origFetch.apply(this,arguments);};}function fixEl(el){if(!el||el.nodeType!==1)return;var t=el.tagName;if(t==='IMG'){var v=el.getAttribute('src');if(v&&v.indexOf('data:')!==0&&v.indexOf('http')!==0){var rv=norm(v);if(rv!==v&&imgDesc&&imgDesc.set)imgDesc.set.call(el,rv);}}else if(t==='VIDEO'){var vs=el.getAttribute('src');if(vs&&vs.indexOf('data:')!==0&&vs.indexOf('http')!==0){var rvs=norm(vs);if(rvs!==vs)origSetAttr.call(el,'src',rvs);}var vp=el.getAttribute('poster');if(vp&&vp.indexOf('data:')!==0&&vp.indexOf('http')!==0){var rvp=norm(vp);if(rvp!==vp)origSetAttr.call(el,'poster',rvp);}}}var mo=new MutationObserver(function(muts){for(var i=0;i<muts.length;i++){var nodes=muts[i].addedNodes;if(!nodes||nodes.length===0)continue;for(var j=0;j<nodes.length;j++){var nd=nodes[j];if(!nd||nd.nodeType!==1)continue;var t=nd.tagName;if(t==='IMG'||t==='VIDEO'){fixEl(nd);}else if(nd.firstElementChild&&nd.getElementsByTagName){var imgs=nd.getElementsByTagName('img');for(var k=0;k<imgs.length;k++)fixEl(imgs[k]);var vids=nd.getElementsByTagName('video');for(var q=0;q<vids.length;q++)fixEl(vids[q]);}}}});if(document.documentElement)mo.observe(document.documentElement,{subtree:true,childList:true});})();`;

// Build clean standalone HTML using current dist/index.html head metadata
let standalone = indexHtml
  .replace(/<script\s+type="module"[^>]*src="[^"]+"[^>]*><\/script>/i, '')
  .replace(/<link\s+rel="stylesheet"[^>]*href="[^"]+"[^>]*\/?>/i, '');

standalone = standalone.replace(
  '</head>',
  `<style>${safeCss}</style><script>${shim}</script></head>`
);

standalone = standalone.replace(
  '</body>',
  `<script type="module">${safeJs}</script></body>`
);

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, standalone, 'utf8');
fs.mkdirSync(path.dirname(distOutPath), { recursive: true });
fs.writeFileSync(distOutPath, standalone, 'utf8');

const sizeMb = (Buffer.byteLength(standalone, 'utf8') / (1024 * 1024)).toFixed(2);
console.log(
  `Built standalone HGNICE.html (${sizeMb} MB, ${Object.keys(assetMap).length} embedded assets) -> ${outPath}`
);
