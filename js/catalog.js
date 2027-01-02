// Shared by the website, editor, and publishing service.
(function (root) {
  'use strict';
  const sections = {
    loiBac: 'loi-bac', hocThoVan: 'hoc-tho-van', tuHaoTphcm: 'tu-hao-tphcm',
    khongGianTruongEm: 'khong-gian-truong-em'
  };
  const modelKeys = ['nharong', 'nhathoducba', 'ubnd', 'denbenduoc', 'dinhdoclap', 'langbac', 'benthanh'];
  const blank = 'assets/empty.svg';
  const labels = {
    'lb-d1':'Giới thiệu','lb-d2':'Học liệu','lb-d3':'Tư liệu & Ảnh','lb-d4':'Mô hình 3D',
    'lb-d5':'Video & Podcast','lb-d6':'Sáng tác','lb-d7':'Sưu tầm',
    'hv-d1':'Tổng quan','hv-d2':'Tuyên ngôn độc lập','hv-d3':'Mộ (Chiều tối)','hv-d4':'Cảnh khuya',
    'hv-d5':'Va-ren & Phan Bội Châu','hv-d6':'Ngắm trăng','hv-d7':'Sưu tầm',
    'th-d1':'Giới thiệu','th-d2':'Tài liệu','th-d3':'Tranh & Poster','th-d4':'Mô hình 3D',
    'th-d5':'Video & Podcast','th-d6':'Sáng tác','th-d7':'Sưu tầm',
    'te-d1':'Giới thiệu','te-d3':'Hình ảnh','te-d4':'Mô hình 3D','te-d5':'Văn nghệ & Podcast',
    'te-d6':'Sáng tác','te-d7':'Sưu tầm & CLB'
  };
  // Never insert submitted HTML. Read only the src, then rebuild the URL from an allowed provider and ID.
  function embed(value) {
    const input = String(value || '').trim();
    if (!input) return '';
    const src = input.match(/^<iframe\b[^>]*?\s+src\s*=\s*(["'])([^"']+)\1[^>]*>\s*<\/iframe>$/i)?.[2] || input;
    let u;
    try { u = new URL(src.replaceAll('&amp;', '&')); } catch { return ''; }
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return '';
    const host = u.hostname.replace(/^(?:www\.|m\.)/, '');
    const [a,b,c,d] = u.pathname.split('/').filter(Boolean);
    if (['youtube.com','youtube-nocookie.com','youtu.be','music.youtube.com'].includes(host)) {
      const id = host === 'youtu.be' ? a : a === 'watch' ? u.searchParams.get('v') : ['embed','shorts','live'].includes(a) ? b : '';
      const start = u.searchParams.get('start') || u.searchParams.get('t') || '';
      if (/^[\w-]{11}$/.test(id || '')) return 'https://www.youtube-nocookie.com/embed/' + id +
        (/^\d{1,6}s?$/.test(start) ? '?start=' + parseInt(start, 10) : '');
      const list = u.searchParams.get('list');
      if (['playlist','embed'].includes(a) && /^[\w-]{10,100}$/.test(list || '')) return 'https://www.youtube-nocookie.com/embed/videoseries?list=' + list;
    }
    if (host === 'drive.google.com') {
      const id = a === 'file' && b === 'd' ? c : u.searchParams.get('id');
      if (/^[\w-]{10,160}$/.test(id || '')) {
        const key = u.searchParams.get('resourcekey');
        return 'https://drive.google.com/file/d/' + id + '/preview' + (/^[\w-]+$/.test(key || '') ? '?resourcekey=' + key : '');
      }
    }
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const id = a === 'video' ? b : a;
      if (/^\d{5,14}$/.test(id || '')) return 'https://player.vimeo.com/video/' + id;
    }
    if (host === 'open.spotify.com') {
      const [kind,id] = a === 'embed' || a?.startsWith('intl-') ? [b,c] : [a,b];
      if (['track','episode','album','playlist','show'].includes(kind) && /^[\w]{22}$/.test(id || '')) return 'https://open.spotify.com/embed/' + kind + '/' + id;
    }
    if (host === 'tiktok.com') {
      const id = a === 'player' && b === 'v1' || b === 'video' ? c : d;
      if (/^\d{15,24}$/.test(id || '')) return 'https://www.tiktok.com/player/v1/' + id;
    }
    return '';
  }

  const modelDefaults = {modelSrc:'', audioSrc:'', autoRotate:true, rotationSpeed:100, angle:24, tilt:6, magnify:100, lighting:100};
  // Extend pre-existing drafts and backups in memory, without rewriting revision history.
  function upgrade(data) {
    for (const m of Object.values(data.site.modelMeta)) {
      for (const [k,v] of Object.entries(modelDefaults)) if (!(k in m)) m[k]=v;
    }
    if (!('autoPlay' in data.brand.logoStory)) data.brand.logoStory.autoPlay=true;
    for(const key of Object.keys(sections)) for(const b of data[key].bands) {
      const narrated=[...(b.quotes||[]), ...(b.quoteGroups||[]).flatMap(g=>g.quotes),
        ...(b.books||[]), ...(b.urbanPoster?.items||[]), b.poem, b.work];
      if(['creative','collection','media'].includes(b.type)) narrated.push(...b.items);
      for(const item of narrated) if(item && !('audioSrc' in item)) item.audioSrc='';
    }
    return data;
  }
  function enrich(data, site) {
    data.site ??= structuredClone(site);
    for (const key of Object.keys(sections)) {
      for (const band of data[key].bands) {
        band.navLabel ??= labels[band.id] || band.title;
        band.hidden ??= false;
        (band.items || band.books || []).forEach((item, i) => {
          item.id ??= band.id + '-' + (i+1);
          if (band.type === 'media') {
            item.embedUrl ??= '';
            item.category ??= '';
            if (item.imgSrc == null) item.imgSrc = 'assets/images/' + ['ben-nha-rong-dem','nha-hat-tphcm','buu-dien-sai-gon','landmark-81'][i%4] + '.jpg';
          }
          if (['creative','collection'].includes(band.type)) {
            for (const k of ['author','date','body','desc','imgSrc','url','embedUrl']) item[k] ??= '';
          }
          if (band.books) {
            for (const k of ['authorYear','sourceCredit','imgSrc','excerpt','url']) item[k] ??= '';
            item.intro ??= [];
            item.highlights ??= [];
          }
        });
        if (band.poem) band.poem.phienAm ??= '';
        if (band.work || band.content) {
          const v = band.work || band.content;
          v.imgSrc ??= '';
          v.imgCaption ??= '';
        }
      }
    }
    data.quizQuestions.forEach(q => {q.imgSrc ??= '';});
    return upgrade(data);
  }
  function published(source, previewBand) {
    const data = {...source};
    for (const key of Object.keys(sections)) {
      data[key] = {...data[key], bands:data[key].bands.filter(b => !b.hidden || b.id===previewBand)};
      const visible = new Set(data[key].bands.map(b => b.id));
      data[key].bands = data[key].bands.map(b => b.summaryTable ? {...b, summaryTable:{...b.summaryTable,
        rows:b.summaryTable.rows.filter(r=>visible.has(r.bandId))}} : b);
    }
    const connect={...source.site.connect};
    const used = new Set([...source.site.home.models,...source.site.map.models,...source.touchpoints.map(p=>p.modelKey)]);
    for (const key of Object.keys(sections)) for(const b of data[key].bands) b.models?.forEach(k=>used.add(k));
    const modelMeta=Object.fromEntries(Object.entries(source.site.modelMeta).filter(([k])=>used.has(k)));
    data.site={...source.site,connect,modelMeta};
    connect.sections=connect.sections.map(section=>{
      if(!section.hidden)return section;
      if(section.id===previewBand)return {...section,hidden:false};
      if(section.id==='kn-cam-nhan')data.initialReflections=[];
      if(section.id==='kn-quiz')data.quizQuestions=[];
      if(section.id==='kn-hau-truong')connect.behind=[];
      if(section.id==='kn-gioi-thieu')connect.intro='';
      return {id:section.id,hidden:true};
    });
    return data;
  }
  const api = { sections, modelKeys, modelDefaults, blank, labels, embed, enrich, upgrade, published };
  if (typeof module !== 'undefined') module.exports = api;
  else {
    root.Cham = api;
    if (root.CHAM_DATA && !root.CHAM_DATA.site) enrich(root.CHAM_DATA, root.CHAM_SITE);
  }
})(globalThis);
