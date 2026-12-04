import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname,resolve,sep } from 'node:path';
const root = resolve(process.argv[2] || 'dist');
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.webp':'image/webp',
  '.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon','.xml':'application/xml','.ics':'text/calendar',
  '.webmanifest':'application/manifest+json','.json':'application/json','.txt':'text/plain; charset=utf-8'};
createServer(async (req,res) => {
  try {
    const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file = resolve(root,'.'+path+(path.endsWith('/')?'index.html':''));
    if (!file.startsWith(root+sep)) throw Error('Außerhalb des Ausgabeverzeichnisses');
    const data = await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream'}).end(data);
  } catch {
    const data = await readFile(resolve(root,'404.html')).catch(()=>Buffer.from('Nicht gefunden'));
    res.writeHead(404,{'Content-Type':types['.html']}).end(data);
  }
}).listen(Number(process.env.PORT??8080),'127.0.0.1',()=>console.log('http://127.0.0.1:'+(process.env.PORT??8080)));
