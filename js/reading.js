window.Reading = (() => {
  const esc = s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const link = (key,band,item)=>`<a class="link-editorial read-more" href="#${Cham.sections[key]}/${esc(band.id)}/${esc(item.id)}">Đọc bài</a>`;
  const placeholder = () => '<div class="empty-frame"><img alt="Chưa có ảnh" src="assets/empty.svg"></div>';
  function player(url,title) {
    const src=Cham.embed(url);
    if(!src)return '';
    return `<div class="cham-player"><iframe src="${esc(src)}" title="${esc(title)}" allow="fullscreen; picture-in-picture; encrypted-media" allowfullscreen loading="lazy"></iframe>
      <a class="link-editorial" href="${esc(src)}" target="_blank" rel="noopener noreferrer">Mở trình phát ở cửa sổ mới</a></div>`;
  }
  function article(root,hash,bandId,id,copy,speak) {
    const key=Object.keys(Cham.sections).find(k=>Cham.sections[k]===hash);
    const section=window.CHAM_DATA[key];
    const band=section?.bands.find(b=>b.id===bandId);
    const item=['creative','collection'].includes(band?.type) && band.items.find(x=>x.id===id);
    const back=`<a class="link-editorial" href="#${esc(key?hash:'home')}/${esc(band?.id||'')}">‹ ${esc(band?.title||section?.title||'Trang chủ')}</a>`;
    if(!item) {
      root.innerHTML=`<div class="cham-reading">${back}<h1>Bài viết không còn hiển thị</h1></div>`;
      return;
    }
    const body=item.body || item.desc || '';
    const more=band.items.filter(i=>i!==item).slice(0,4);
    root.innerHTML=`<article class="cham-reading">
      ${back}<div class="card-tag">${esc(item.tag)}</div>
      <h1 tabindex="-1">${esc(item.title)}</h1>
      <p class="article-by">${[item.author,item.date].filter(Boolean).map(esc).join(' · ')}</p>
      <div class="article-tools">
        <button type="button" class="btn btn-outline-bronze" data-read>Nghe đọc</button>
        <button type="button" class="btn btn-outline-bronze" data-copy>Chép liên kết</button>
        <button type="button" class="btn btn-outline-bronze" data-print>In bài</button>
      </div>
      ${item.imgSrc?`<img class="article-image" alt="${esc(item.title)}" src="${esc(item.imgSrc)}">`:''}
      ${item.body&&item.desc?`<p class="article-lead">${esc(item.desc)}</p>`:''}
      <div class="article-body ${/thơ|thi phẩm/i.test(item.tag)?'is-poem':''}">${esc(body)}</div>
      ${player(item.embedUrl,item.title)}
      ${/^https:\/\//i.test(item.url)?`<a class="link-editorial" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Mở tài liệu liên quan</a>`:''}
      ${more.length?`<nav class="related"><h2>Trong cùng chuyên mục</h2>${more.map(x=>`<a href="#${hash}/${band.id}/${x.id}">${esc(x.title)}</a>`).join('')}</nav>`:''}
    </article>`;
    document.title=item.title+' · CHẠM';
    root.querySelector('[data-copy]').onclick=()=>copy(new URL('#'+hash+'/'+band.id+'/'+item.id,location.href.split('?')[0]).href,'Đã sao chép liên kết');
    root.querySelector('[data-read]').onclick=e=>speak(item.title+'. '+body,e.currentTarget,item.audioSrc);
    root.querySelector('[data-print]').onclick=()=>window.print();
    root.querySelector('h1').focus({preventScroll:true});
  }
  function shelves(root, icon, preview) {
    const cleaners=[];
    const settings=window.CHAM_DATA.site.display;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    root.querySelectorAll('[data-shelf]').forEach(grid=>{
      if(!grid.children.length) {grid.innerHTML=placeholder();grid.classList.add('empty-shelf');return;}
      const label=grid.dataset.shelf;
      const nav=document.createElement('div');
      nav.className='shelf-nav';
      nav.innerHTML=`<button type="button" class="all-items"></button>
        <button type="button" data-step="-1" aria-label="Xem mục trước">${icon('chevronLeft',18)}</button>
        <button type="button" data-pause>Ⅱ</button>
        <button type="button" data-step="1" aria-label="Xem mục tiếp">${icon('chevronRight',18)}</button>`;
      grid.before(nav);grid.classList.add('shelf-grid');
      grid.setAttribute('role','region');grid.setAttribute('aria-label',label);
      const all=nav.querySelector('.all-items'),pause=nav.querySelector('[data-pause]');
      const max=grid.classList.contains('editorial-columns-2')?2:grid.classList.contains('books-showcase-grid')?settings.columns:
        grid.classList.contains('gallery-grid')?4:3;
      let inView=false,paused=false,expanded=false,timer,active=false,hold=0;
      let cards=[];
      function schedule(){
        clearTimeout(timer);
        const canPlay=settings.autoScroll&&!preview&&!reduced.matches;
        pause.hidden=!canPlay||expanded;
        if(!canPlay||!inView||!active||expanded||paused||document.hidden)return;
        timer=setTimeout(()=>{
          if(!grid.matches(':hover,:focus-within')&&!nav.matches(':hover,:focus-within')&&Date.now()>=hold&&!document.querySelector('.modal-backdrop.open, #modal-backdrop.open, .search-overlay.open'))step(1);
          schedule();
        },settings.interval*1000);
      }
      function step(dir) {
        const width=cards[1]?.offsetLeft-cards[0]?.offsetLeft;
        if(!width)return;
        const end=grid.scrollWidth-grid.clientWidth;
        const pos=grid.scrollLeft;
        const left=dir>0&&pos>=end-2?0:dir<0&&pos<2?end:pos+dir*width;
        grid.scrollTo({left,behavior:reduced.matches?'instant':'smooth'});
      }
      function refresh(){
        cards=Array.from(grid.children).filter(x=>!x.hidden);
        const columns=Math.min(max,Math.max(1,Math.floor((grid.clientWidth+20)/265)));
        grid.style.setProperty('--columns',columns);
        active=cards.length>columns;
        if(!active)expanded=false;
        nav.hidden=!active;
        grid.classList.toggle('as-rows',expanded);
        grid.tabIndex=active&&!expanded?0:-1;
        all.textContent=expanded?'Thu gọn':'Xem tất cả ('+cards.length+')';
        all.setAttribute('aria-expanded',String(expanded));
        nav.querySelectorAll('[data-step]').forEach(el=>el.hidden=expanded);
        schedule();if(expanded)pause.hidden=true;
      }
      function togglePause() {
        paused=!paused;pause.textContent=paused?'▷':'Ⅱ';
        const label=paused?'Tiếp tục tự lướt':'Tạm dừng tự lướt';
        pause.setAttribute('aria-label',label);pause.title=label;
        pause.setAttribute('aria-pressed',String(paused));schedule();
      }
      nav.onclick=e=>{
        const b=e.target.closest('button');if(!b)return;
        if(b===all){expanded=!expanded;grid.scrollLeft=0;refresh();}
        else if(b===pause)togglePause();
        else {step(Number(b.dataset.step));schedule();}
      };
      grid.onkeydown=e=>{
        if(!active||expanded||!['ArrowLeft','ArrowRight'].includes(e.key))return;
        e.preventDefault();step(e.key==='ArrowLeft'?-1:1);
      };
      const holdScroll=()=>{hold=Date.now()+10000;};
      grid.addEventListener('pointerdown',holdScroll,{passive:true});
      grid.addEventListener('touchmove',holdScroll,{passive:true});
      const sizes=new ResizeObserver(refresh);sizes.observe(grid);
      const visible=new IntersectionObserver(([e])=>{inView=e.isIntersecting;schedule();});
      visible.observe(grid);
      const filters=new MutationObserver(()=>{grid.scrollLeft=0;refresh();});
      filters.observe(grid,{attributes:true,subtree:true,attributeFilter:['hidden']});
      document.addEventListener('visibilitychange',schedule);
      reduced.addEventListener('change',schedule);
      paused=true;togglePause();refresh();
      cleaners.push(()=>{clearTimeout(timer);sizes.disconnect();visible.disconnect();filters.disconnect();
        document.removeEventListener('visibilitychange',schedule);reduced.removeEventListener('change',schedule);});
    });
    return ()=>cleaners.forEach(fn=>fn());
  }
  function syncChrome(data) {
    const {nav,display,home}=data.site;
    document.documentElement.style.setProperty('--poem-scale',display.poemSize/100);
    document.documentElement.style.setProperty('--vermilion',display.accent);
    document.title=data.brand.name+' – '+data.brand.subtitle;
    document.querySelectorAll('.brand-name,.footer-brand-name').forEach(el=>el.textContent=data.brand.name);
    document.querySelectorAll('.brand-logo-img,.footer-logo-img,.mobile-drawer-logo').forEach(el=>el.src=home.logoSrc||Cham.blank);
    document.querySelector('.brand-sub').textContent=nav.shortTitle;
    document.querySelector('.mobile-drawer-sub').textContent=nav.shortTitle;
    for(const sel of ['.nav-link','.mobile-nav-link'])document.querySelectorAll(sel).forEach((el,i)=>el.textContent=nav.links[i]);
    const [links,channels]=document.querySelectorAll('.footer-links');
    links.querySelectorAll('a').forEach((a,i)=>a.textContent=nav.footerLinks[i]);
    channels.innerHTML=data.channels.filter(ch=>/^https:\/\//i.test(ch.url)).map(ch=>`<li><a href="${esc(ch.url)}" target="_blank" rel="noopener noreferrer">${esc(ch.name)}: ${esc(ch.handle)}</a></li>`).join('');
    document.querySelector('.footer-about').textContent=nav.about;
    document.querySelectorAll('.footer-bottom span').forEach((el,i)=>el.textContent=nav.credits[i]);
    document.querySelector('.site-footer').id='site-footer';
  }
  document.addEventListener('error',e=>{
    if(e.target instanceof HTMLImageElement&&!e.target.src.endsWith('/assets/empty.svg')){
      e.target.classList.add('missing');e.target.src=Cham.blank;
    }
  },true);
  return {link,player,article,shelves,syncChrome,placeholder};
})();
