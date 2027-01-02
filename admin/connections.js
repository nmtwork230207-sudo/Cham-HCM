import {esc,icon} from './fields.js';
const endpoint='https://chamhcm.vercel.app/mcp';
const examples=[
  'Cho mình xem các chuyên mục đang có trên CHẠM.',
  'Viết một bài ngắn về ngày hội đọc sách ở trường. Lưu nháp cho mình xem, chưa đăng nhé.',
  'Tìm bài về ngày hội đọc sách và cho mình xem bản nháp.',
  'Rút gọn đoạn đầu bài đó còn hai câu, giữ nguyên các đoạn khác. Chỉ lưu nháp.'
];
const when=time=>new Date(time).toLocaleString('vi-VN');
export function connectionPanel({api,dialog,modal,tab}) {
  modal('Hệ thống',`<div class="integrations">
    <div class="connect-tabs" role="group" aria-label="Dịch vụ">
      <button type="button" data-service="supabase">${icon('cloud-check')}Dữ liệu</button>
      <button type="button" data-service="mcp">${icon('link-2')}MCP AI</button>
    </div>
    <div class="connect-body"></div>
    <div class="connect-actions"><span class="connect-result" role="status"></span>
    <button type="button" class="outlined" data-system="refresh">${icon('refresh-cw')}Làm mới</button></div>
  </div>`);
  const panel=dialog.querySelector('.integrations'),body=panel.querySelector('.connect-body');
  const status=panel.querySelector('.connect-result');
  let version=0,timer,pending;
  const active=n=>n===version&&panel.isConnected&&dialog.open;
  const btn=(action,label,cls='outlined',id='')=>`<button type="button" class="${cls}" data-system="${action}" data-id="${esc(id)}">${label}</button>`;
  function show(){
    clearTimeout(timer);
    pending=null;status.textContent='';
    panel.querySelectorAll('[data-service]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.service===tab)));
    body.innerHTML=tab==='supabase'?'<p>Đang đọc dữ liệu…</p>':`
      <div class="chat-guide" hidden>
        <h3>Nhờ ChatGPT giúp bạn</h3>
        <p>Chọn CHẠM trong ChatGPT rồi nhắn như đang nói chuyện. Bấm vào một câu để sao chép.</p>
        <div class="chat-examples"></div>
      </div>
      <details class="new-link" open><summary>Kết nối với ChatGPT</summary>
      <p>Thêm địa chỉ dưới đây vào ChatGPT, chọn OAuth rồi dán mã xác nhận.</p>
      <div class="system-url"><code>${endpoint}</code>${btn('copy','Chép URL')}</div>
      <form id="grant-form"><label for="request-code">Mã xác nhận từ ChatGPT</label>
      <div class="system-code"><input id="request-code" required autocomplete="off" placeholder="Dán mã kết nối" maxlength="40">
      <button type="submit" class="primary">Kiểm tra</button></div></form>
      <div class="review-grant" role="status"></div></details>
      <h3>Quyền đã cấp</h3><div class="system-grants"></div>`;
    const form=body.querySelector('form');
    if(form){
      form.onsubmit=e=>{e.preventDefault();approve('check').catch(report);};
      form.oninput=()=>{pending=null;body.querySelector('.review-grant').replaceChildren();};
    }
    refresh();
  }
  const report=e=>{status.textContent=e.message;};
  async function refresh(){
    clearTimeout(timer);
    const n=++version;
    try {
      if(tab==='supabase'){
        const s=await api('admin/metrics');
        if(!active(n))return;
        const name=s.storage==='supabase'?'Supabase':'SQLite';
        body.innerHTML=`<div class="connection-state">${icon('circle-check')}<div><strong>${name} · Đang kết nối</strong>
          <p>Đọc dữ liệu trong ${s.elapsed} ms · Cập nhật mỗi 10 giây</p></div></div>
          <dl class="system-metrics">${[['Phiên bản đang đăng',s.rev],['Tổng số phiên bản',s.revisions],['Tệp gốc của website',s.assets??'Khởi động lại máy chủ để xem'],['Tệp tải lên',s.media],['Bài gửi đến',s.inbox]].map(([label,v])=>'<div><dt>'+label+'</dt><dd>'+v+'</dd></div>').join('')}</dl>`;
      }else{
        const c=await api('admin/connections');
        if(!active(n))return;
        const form=body.querySelector('form');
        const area=body.querySelector('.system-grants');
        form.hidden=c.storage!=='supabase'||(!c.stdio&&!c.web);
        if(form.hidden)area.textContent='Duyệt kết nối trên máy quản trị dùng Supabase.';
        else {
          const list=await api('admin/grants');
          if(!active(n))return;
          const guide=body.querySelector('.chat-guide');
          guide.hidden=!list.length;
          const count=list.some(g=>g.mode==='manage')?examples.length:1;
          guide.querySelector('.chat-examples').innerHTML=examples.slice(0,count).map((s,i)=>btn('example',esc(s),'outlined',String(i))).join('');
          if(!form.querySelector('input').value&&!body.querySelector('.review-grant').textContent&&list.length)body.querySelector('.new-link').open=false;
          area.innerHTML=list.map(g=>`<div class="system-grant"><span>ChatGPT · ${esc(g.id.slice(-6))}<small>${g.mode==='published'?'Chỉ đọc':'Quản trị'} · Đến ${when(g.until)}</small></span><div class="grant-controls">${btn(g.mode==='manage'?'downgrade':'upgrade',g.mode==='manage'?'Chuyển về chỉ đọc':'Cấp quyền quản trị','outlined',g.id)}${btn('revoke','Thu hồi','remove',g.id)}</div></div>`).join('')||'<p>Chưa cấp quyền nào.</p>';
        }
      }
      status.textContent='Cập nhật lúc '+new Date().toLocaleTimeString('vi-VN');
    }catch(e){
      if(!active(n))return;
      if(tab==='supabase')body.innerHTML='<p class="invalid">Không đọc được dữ liệu.</p>';
      report(e);
    }finally{
      if(active(n)&&tab==='supabase')timer=setTimeout(()=>{if(active(n))refresh();},10000);
    }
  }
  async function approve(action,id){
    const input=body.querySelector('#request-code'),area=body.querySelector('.review-grant');
    const code=input.value.trim().toLowerCase();
    if(action!=='check'&&action!=='revoke'&&code!==pending)return;
    input.disabled=true;
    try{
      if(action==='allow'&&!confirm('Cấp quyền xem hộp thư, sửa, đăng và xóa nội dung cho ChatGPT trong 30 ngày?'))return;
      const result=await api('admin/grants',{id:id||code,action});
      if(!input.isConnected)return;
      if(action==='check'){
        pending=code;
        area.innerHTML=`<strong>ChatGPT · ${esc(code.slice(-6))}</strong><p>Chỉ đọc bài đã đăng trong 30 ngày. Quyền quản trị còn cho phép xem hộp thư, sửa, đăng và xóa nội dung.</p>
        <div class="connect-actions">${btn('deny','Từ chối')}${btn('allow','Cấp quyền quản trị')}${btn('read','Duyệt chỉ đọc','primary')}</div>`;
      }else{
        pending=null;input.value='';
        area.textContent=result.revoked?'Đã thu hồi quyền.':result.approved?'Đã duyệt. Quay lại cửa sổ ChatGPT để tiếp tục.':'Đã từ chối.';
        refresh();
      }
    }finally{input.disabled=false;}
  }
  panel.onclick=async e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.service){tab=b.dataset.service;show();return;}
    const action=b.dataset.system;
    if(!action)return;
    b.disabled=true;
    try{
      if(action==='refresh')await refresh();
      else if(action==='upgrade'||action==='downgrade'){
        const up=action==='upgrade';
        const question=up?'Cho phép ChatGPT xem hộp thư, sửa, đăng và xóa nội dung đến ngày hết hạn hiện tại?':'Chỉ cho ChatGPT đọc nội dung đã đăng?';
        if(!confirm(question))return;
        await api('admin/grants',{id:b.dataset.id,action:'changeRole',mode:up?'manage':'published',confirm:true});
        await refresh();
        status.textContent=up?'Đã cấp quyền quản trị. Hãy làm mới công cụ trong ChatGPT.':'ChatGPT chỉ đọc được nội dung công khai.';
      }
      else if(action==='example'){await navigator.clipboard.writeText(examples[Number(b.dataset.id)]);status.textContent='Đã chép câu mẫu. Dán vào ChatGPT để dùng.';}
      else if(action==='copy'){await navigator.clipboard.writeText(endpoint);status.textContent='Đã chép địa chỉ MCP.';}
      else if(action!=='revoke'||confirm('Ngắt kết nối ChatGPT này?'))await approve(action,b.dataset.id);
    }catch(e){report(e);}finally{b.disabled=false;}
  };
  dialog.addEventListener('close',()=>{clearTimeout(timer);version++;},{once:true});
  show();
}
