#!/usr/bin/env node
// Serve only the prebuilt, local game. No packages, network calls or backend.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root=fileURLToPath(new URL('../dist/',import.meta.url));
const port=Number(process.env.PORT||4173);
if(!Number.isInteger(port)||port<1024||port>65535){console.error('PORT must be an integer between 1024 and 65535.');process.exit(1);}
try{await stat(resolve(root,'index.html'));}catch{console.error('The production build is missing. For the source download, run npm ci and npm run build first, or use npm run dev.');process.exit(1);}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const server=createServer(async(request,response)=>{
  response.setHeader('X-Content-Type-Options','nosniff');response.setHeader('Cache-Control','no-cache');
  if(!['GET','HEAD'].includes(request.method)){response.writeHead(405,{Allow:'GET, HEAD'});response.end('Read-only static game server.');return;}
  try{
    let path=decodeURIComponent(new URL(request.url,'http://game.local').pathname);
    if(path==='/')path='/index.html';
    const file=resolve(root,'.'+path);
    if(!file.startsWith(resolve(root)+sep)){response.writeHead(403);response.end('Forbidden');return;}
    const bytes=await readFile(file);response.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Content-Length':bytes.length});response.end(request.method==='HEAD'?undefined:bytes);
  }catch(error){response.writeHead(error instanceof URIError?400:404);response.end('Game file not found.');}
});
server.on('error',error=>{console.error(error.code==='EADDRINUSE'?`Port ${port} is in use. Close the other game server or choose a different PORT.`:error.message);process.exitCode=1;});
server.listen(port,'0.0.0.0',()=>{
  const url=`http://localhost:${port}`;
  console.log(`\nANGEL CS2 MANAGER 0.2\nOpen ${url}\nKeep this window open while playing. Ctrl+C stops the server.\nSaves stay in this browser at this address. Export a JSON backup before moving.\n`);
  if(process.argv.includes('--open')){
    const command=process.platform==='win32'?['cmd',['/c','start','',url]]:process.platform==='darwin'?['open',[url]]:['xdg-open',[url]];
    const child=spawn(...command,{stdio:'ignore',detached:true});child.on('error',()=>{});child.unref();
  }
});
