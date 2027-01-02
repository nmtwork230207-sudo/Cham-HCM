window.wireSubmissions = function (preview) {
  const byId = id=>document.getElementById(id);
  const count=byId('ref-char-count');
  const text=byId('ref-content');
  if(text)text.oninput=()=>{count.textContent=text.value.length+' / 500';};
  const type=byId('sub-type');
  function sourceRule(){
    byId('sub-source').required=type.value.includes('AI');
    byId('sub-source-req').textContent=byId('sub-source').required?'(Bắt buộc đối với tranh vẽ / đồ họa AI)':'(Khuyến khích; bắt buộc với tranh AI & tư liệu sưu tầm)';
  }
  if(type){type.onchange=sourceRule;sourceRule();}
  if(text)text.required=true;
  for(const [id,prefix,kind] of [['reflection-form','ref','reflection'],['submit-work-form','sub','work']]) {
    const form=byId(id);
    if(!form)continue;
    const get=k=>byId(prefix+'-'+k);
    const button=form.querySelector('button[type=submit]'), feedback=get('feedback');
    const initial=button.textContent;
    let requestId;
    function message(msg,ok=false,field){
      feedback.className='form-feedback-msg '+(ok?'is-success':'is-error');
      feedback.textContent=msg;
      if(field) {
        field.setAttribute('aria-invalid','true');
        field.setAttribute('aria-describedby',feedback.id);
        field.focus();
      }
    }
    form.oninput=e=>{requestId=null;e.target.removeAttribute('aria-invalid');};
    form.onsubmit=async e=>{
      e.preventDefault();
      if(button.disabled || get('hp').value)return;
      if(preview)return message('Bản xem trước không tiếp nhận bài gửi.');
      if(!window.CHAM_REV)return message('Trang đang mở ở chế độ xem tĩnh. Hãy mở trang từ máy chủ để gửi bài.');
      const invalid=Array.from(form.elements).find(el=>!el.validity?.valid || (el.required && !el.value.trim()));
      if(invalid)return message(invalid.type==='email'?'Vui lòng nhập địa chỉ email hợp lệ.':invalid.type==='checkbox'?'Vui lòng xác nhận bản quyền.':'Vui lòng điền thông tin còn thiếu.',false,invalid);
      const file=get('file')?.files[0];
      const limit=window.CHAM_UPLOAD_MB||20;
      if(file && file.size>limit*1024*1024)return message('Tệp vượt quá '+limit+' MB. Hãy gửi qua liên kết.',false,get('file'));
      const body=new FormData();
      requestId ||= crypto.randomUUID();
      body.set('kind',kind);body.set('requestId',requestId);
      for(const field of ['name','school','email','section','type','title','content','source'])if(get(field))body.set(field,get(field).value.trim());
      if(file)body.set('file',file);
      if(get('consent'))body.set('consent',String(get('consent').checked));
      form.setAttribute('aria-busy','true');
      const controls=Array.from(form.elements);
      controls.forEach(el=>el.disabled=true);
      feedback.textContent='';button.textContent='Đang gửi…';
      let problem;
      try {
        const res=await fetch('/api/submissions',{method:'POST',headers:{'X-Cham':'1'},body,signal:AbortSignal.timeout(45000)});
        const result=await res.json();
        if(!res.ok||!result.ref)throw Object.assign(Error(result.error),{field:result.field,known:true});
        const code=result.ref;
        message('Ban biên tập đã nhận '+(kind==='work'?'tác phẩm':'cảm nhận')+'. Mã tham chiếu '+code+'.',true);
        if(kind==='work'){
          byId('submitted-empty')?.remove();
          const el=document.createElement('div');
          el.className='submitted-list-entry';
          el.textContent=body.get('title')+' · '+code+' · Chờ biên tập rà soát';
          byId('submitted-list').prepend(el);
        }
        requestId=null;
        form.reset();
        if(kind==='reflection')count.textContent='0 / 500';
        else sourceRule();
      } catch(err) {problem=err;}
      finally {
        controls.forEach(el=>el.disabled=false);
        button.textContent=initial;form.removeAttribute('aria-busy');
        if(problem)message(problem.known?problem.message:'Chưa xác nhận được bài gửi. Hãy kiểm tra mạng và gửi lại.',false,get(problem.field));
      }
    };
  }
};
