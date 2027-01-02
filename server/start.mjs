import { build } from './app.mjs';
import { settings } from './config.mjs';
import { spawn } from 'node:child_process';

const config = settings();
const openLocal = process.argv.includes('--open') && config.local && process.platform==='win32';
function openAdmin(){
  if(openLocal)spawn('explorer.exe',[config.origin+'/admin/'],{windowsHide:true,stdio:'ignore'}).on('error',()=>console.log(config.origin+'/admin/')).unref();
}
const {app, store} = await build(config);
const server = app.listen(config.port, config.host, () => {
  console.log('CHẠM   ' + config.origin + '/admin/');
  console.log('Kho nội dung đang dùng: '+config.storage);
  openAdmin();
});
server.on('error', async err => {
  store.close();
  if(openLocal && err.code==='EADDRINUSE'){
    try{
      const state=await (await fetch(config.origin+'/api/session',{redirect:'error',signal:AbortSignal.timeout(2500)})).json();
      if(typeof state.setup==='boolean' && typeof state.authenticated==='boolean')return openAdmin();
    }catch{ /* A different application may own this port. */ }
  }
  console.error(err.code === 'EADDRINUSE' ? 'Cổng đã được sử dụng. Kiểm tra PORT trong .env.' : err.message);
  process.exitCode = 1;
});
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(()=>store.close()));
