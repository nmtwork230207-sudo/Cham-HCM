import express from 'express';
import compression from 'compression';
import { join } from 'node:path';
import { root } from './config.mjs';
import { webAuthentication } from './web-admin.mjs';
import { authentication } from './auth.mjs';
import { storage, problem } from './storage.mjs';
import { editorial, seed } from './content.mjs';
import {adminGrants} from './grants.mjs';
import assets from './assets.json' with {type:'json'};
import { fileRoutes } from './files.mjs';

export async function build(config) {
  const app = express();
  const store = await storage(config, config.web?undefined:seed);
  const editor = editorial(store);
  const expected = new URL(config.origin).host;
  app.disable('x-powered-by');
  app.use((req,res,next)=>{
    if (req.get('Host') !== expected) return res.status(403).end();
    res.set({
      'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'strict-origin-when-cross-origin',
      'X-Frame-Options':req.path.startsWith('/admin')?'DENY':'SAMEORIGIN',
      'Content-Security-Policy':"default-src 'self'; script-src 'self'; img-src 'self' https: data: blob:; media-src 'self' https:; connect-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-src 'self' https://www.youtube-nocookie.com https://drive.google.com https://player.vimeo.com https://open.spotify.com https://www.tiktok.com; frame-ancestors "+(req.path.startsWith('/admin')?"'none'":"'self'")
    });
    next();
  });
  if(!config.web)app.use(compression());
  app.use('/api/login',express.json({limit:'2kb'}));
  app.use(express.json({limit:config.web?'4mb':'7mb'}));
  const signedIn = config.web?webAuthentication(app,config):await authentication(app,config);
  fileRoutes(app,editor,signedIn);
  adminGrants(app,config);
  app.get('/api/admin/metrics',async(req,res)=>{
    const start=performance.now();
    const [stats,rev]=await Promise.all([store.stats(),store.publishedRev()]);
    res.json({...stats,rev,assets:Object.keys(assets).length,storage:config.storage,elapsed:Math.round(performance.now()-start)});
  });
  app.get('/api/admin/connections',async(req,res)=>{
    const rev=await store.publishedRev();
    res.json({storage:config.storage,rev,http:!!(config.token||config.oauth),oauth:!!config.oauth,
      ...(config.web?{web:true}:{}),
      stdio:config.local?join(root,'server','stdio.mjs').replaceAll('\\','/'):undefined});
  });
  app.get('/api/admin/content',async(req,res)=>{
    const head = await store.latest(false);
    res.json({...head,liveRev:(await editor.publicView()).rev,storage:config.storage});
  });
  app.get('/api/admin/history',async(req,res)=>res.json(await store.history()));
  app.get('/api/admin/history/:rev',async(req,res)=>{
    const rev = Number(req.params.rev);
    const row = Number.isInteger(rev) && await store.byRev(rev);
    if (!row) throw problem(404,'Không tìm thấy phiên bản này.');
    res.json(row);
  });
  app.post('/api/admin/content',async(req,res)=>res.json(await editor.write(req.body || {})));
  app.get('/api/published', async(req,res)=>{
    const live=await editor.publicView();
    if(config.local)res.set('X-Cham-Storage',config.storage);
    res.json(live);
  });
  app.get('/js/data.js',async(req,res)=>{
    const {data,rev} = await editor.publicView();
    res.type('application/javascript').set('Cache-Control','no-cache')
      .send('window.CHAM_REV='+rev+';window.CHAM_DATA='+JSON.stringify(data).replaceAll('<','\\u003c')+';');
  });
  if (config.token || config.oauth) {
    const { mountMcp } = await import('./mcp.mjs');
    mountMcp(app,editor,config);
  }
  app.get(['/','/index.html'],(req,res)=>res.sendFile(join(root,'index.html')));
  for (const folder of ['assets','css','js','admin']) {
    app.use('/'+folder,express.static(join(root,folder),{dotfiles:'deny',maxAge:folder==='assets'?'1d':0}));
  }
  app.use((req,res)=>res.status(404).json({error:'Không tìm thấy nội dung.'}));
  app.use((err,req,res,next)=>{
    if (res.headersSent) return next(err);
    const status = err.code === 'LIMIT_FILE_SIZE' || err.type === 'entity.too.large' ? 413
      : err.name === 'MulterError' ? 422 : err.status || 500;
    const message = status === 413 ? 'Dung lượng quá lớn. Vui lòng chọn tệp nhỏ hơn.'
      : err.expose && err instanceof Error && !err.type ? err.message
      : status < 500 ? 'Dữ liệu không đúng định dạng.' : 'Máy chủ chưa hoàn tất thao tác. Vui lòng thử lại.';
    if (status >= 500) console.error('CHẠM',status,err.name,err.code || '');
    res.status(status).json({error:message,field:err.field});
  });
  return {app,editor,store};
}
