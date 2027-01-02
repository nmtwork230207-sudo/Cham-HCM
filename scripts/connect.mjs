import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {join} from 'node:path';
import {writeFile} from 'node:fs/promises';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {root} from '../server/config.mjs';
import {checkProject,saveSettings} from '../server/connection-check.mjs';

async function stdio() {
  const preset={command:'node',args:[join(root,'server','stdio.mjs').replaceAll('\\','/')]};
  const client=new Client({name:'cham-check',version:'1.0'});
  try{
    await client.connect(new StdioClientTransport({...preset,stderr:'pipe'}));
    const {tools}=await client.listTools();
    const resource=await client.readResource({uri:'cham://structure'});
    const rev=JSON.parse(resource.contents[0].text).rev;
    if(!tools.some(t=>t.name==='cham_read')||!Number.isInteger(rev))throw Error('Không đọc được cấu trúc CHẠM.');
    console.log('MCP stdio hoạt động. Đã tìm thấy '+tools.length+' công cụ. Bản hiện tại số '+rev+'.');
    const path=join(root,'CHAM-MCP.json');
    await writeFile(path,JSON.stringify({mcpServers:{'cham-hcm':preset}},null,2)+'\n',{mode:0o600});
    console.log('Đã tạo '+path);
    console.log('Chỉ nhập vào ứng dụng tin cậy. MCP có quyền chỉnh sửa, đăng bài và đọc hộp thư.');
  }finally{await client.close();}
}

async function menu(){
  if(!process.stdin.isTTY)throw Error('Hãy mở Ket-noi-CHAM.cmd trên máy Windows.');
  let muted=false;
  const out=new Writable({write(chunk,enc,cb){if(!muted)process.stdout.write(chunk);cb();}});
  const rl=createInterface({input:process.stdin,output:out,terminal:true});
  rl.on('SIGINT',()=>{rl.close();process.exit(1);});
  const env=join(root,'.env');
  try {
    console.log('CHẠM · Kết nối dữ liệu và AI\n1. Kiểm tra và thiết lập Supabase\n2. Kiểm tra MCP và tạo CHAM-MCP.json\n3. Quay lại SQLite\n0. Thoát');
    const choice=(await rl.question('Chọn mục rồi bấm Enter  ')).trim();
    if(choice==='2')return await stdio();
    if(!['1','3'].includes(choice))return;
    let values={STORAGE:'sqlite'};
    if(choice==='1'){
      console.log('Chạy supabase/schema.sql trong SQL Editor của dự án trước khi tiếp tục.');
      const url=await rl.question('Project URL  ');
      process.stdout.write('Dán khóa sb_secret_ rồi bấm Enter (khóa được ẩn)  ');
      muted=true;
      const secret=(await rl.question('')).trim();
      muted=false;console.log('\nĐang kiểm tra các bảng và kho tệp riêng…');
      const state=await checkProject(url,secret);
      console.log('Đọc được ba bảng và kho tệp riêng. '+(state.rev?'Dự án có phiên bản số '+state.rev+'.':'Kho nội dung trống. Khi mở lại, CHẠM sẽ tạo bản gốc.'));
      values={STORAGE:'supabase',SUPABASE_URL:state.url,SUPABASE_SECRET_KEY:secret};
    }
    console.log('Đổi nơi lưu sẽ thay đổi dữ liệu đang hiển thị. Không tự sao chép hay xóa dữ liệu ở kho cũ.');
    if((await rl.question('Để lưu cấu hình '+values.STORAGE+' trong .env, gõ LUU rồi bấm Enter  ')).trim()!=='LUU'){
      console.log('Giữ nguyên cấu hình.');return;
    }
    await saveSettings(env,values);
    console.log('Đã lưu. Đóng máy chủ CHẠM đang chạy và khởi động lại cả CHẠM lẫn ứng dụng AI.');
  }finally{rl.close();}
}
try {
  if(process.argv.includes('--stdio'))await stdio();
  else await menu();
} catch(e) {
  console.error('Không hoàn tất. '+String(e.message).replace(/sb_secret_\S+/g,'[đã ẩn]'));
  process.exitCode=1;
}
