/* ==========================================================================
   CHẠM - Main Application Router, 7-Band Renderer & Interactive Modules
   ========================================================================== */

(function () {
  const isPreview = new URLSearchParams(location.search).has('preview') && window.parent !== window;
  let shelfCleanup, lazyObservers=[], routeVersion=0, previewSelection;
  const scripts=new Map();
  function loadScript(src) {
    if(!scripts.has(src))scripts.set(src,new Promise((resolve,reject)=>{
      const el=document.createElement('script');el.src=src;el.onload=resolve;
      el.onerror=()=>{scripts.delete(src);el.remove();reject(Error('Không tải được '+src));};document.head.append(el);
    }));
    return scripts.get(src);
  }
  const appMain = document.getElementById('app-main');
  const navLinks = document.querySelectorAll('.nav-link');
  const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const mobileDrawerBackdrop = document.getElementById('mobile-drawer-backdrop');
  const mobileDrawerClose = document.getElementById('mobile-drawer-close');
  const readerToggleBtn = document.getElementById('reader-toggle-btn');
  const readerPopover = document.getElementById('reader-popover');

  let active3DController = null;
  let activeLightboxNav = null;
  let bandSpyObserver = null;
  let toastTimer = null;
  let revealSweepTimer = null;
  let revealObserver = null;
  let twObserver = null;
  let revealScrollCleanup = null;
  let cleanupWelcomeScroll = null;
  const typewriterTimers = new Set();
  let activeSpeakBtn = null;
  let activeSpeakingItem = null;
  let autoReadState = null;
  let cachedViVoice = null;
  let logoVoiceAudio = null;
  let lastFocusedEl = null;

  function pickVietnameseVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return cachedViVoice;
    const viVoices = voices.filter((v) => /vi(-|_|$)/i.test(v.lang || '') || /vietnam|tiếng việt/i.test(v.name || ''));
    if (!viVoices.length) return null;
    // Prefer natural Southern / Vietnamese voices when available on the OS/browser
    const preferredOrder = [/hoaimy/i, /namminh/i, /linh/i, /google tiếng việt/i, /southern|miền nam|saigon/i, /\ban\b/i];
    for (const rx of preferredOrder) {
      const match = viVoices.find((v) => rx.test(v.name || ''));
      if (match) {
        cachedViVoice = match;
        return match;
      }
    }
    cachedViVoice = viVoices[0];
    return cachedViVoice;
  }

  if ('speechSynthesis' in window && typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', () => {
      cachedViVoice = null;
      pickVietnameseVoice();
    });
  }

  function stopLogoVoice() {
    if (!logoVoiceAudio) return;
    try {
      logoVoiceAudio.pause();
      logoVoiceAudio.currentTime = 0;
    } catch (_) {
      // Ignore media reset errors
    }
    logoVoiceAudio = null;
  }

  /* ========================================================================
     0. SECURITY, ICON & UTILITY HELPERS
     ======================================================================== */
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return '';
  }

  function normalizeVi(str) {
    return String(str == null ? '' : str)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
  }

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function isTouchFirstDevice() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return Boolean(coarse || window.innerWidth < 768);
  }

  function storageGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function storageGetRaw(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : raw;
    } catch (_) {
      return fallback;
    }
  }

  function storageSet(key, val) {
    try {
      localStorage.setItem(key, typeof val === 'string' ? val : JSON.stringify(val));
    } catch (_) {
      // Ignore quota or private-browsing storage errors
    }
  }

  const ICON_PATHS = {
    play: '<polygon points="6 4 20 12 6 20 6 4"/>',
    pause: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
    rotate: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/>',
    reset: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
    hand: '<path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2a8 8 0 0 1-7-4l-2.6-4.5a2 2 0 0 1 3.4-2L8 14"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    chevronLeft: '<polyline points="15 18 9 12 15 6"/>',
    chevronRight: '<polyline points="9 18 15 12 9 6"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    bookmarkFilled: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" fill="currentColor"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'
  };

  function icon(name, size) {
    const body = ICON_PATHS[name] || '';
    const px = Number(size) || 15;
    return `<svg viewBox="0 0 24 24" width="${px}" height="${px}" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;">${body}</svg>`;
  }

  function cleanupActive3D() {
    if (active3DController && typeof active3DController.dispose === 'function') {
      active3DController.dispose();
    }
    active3DController = null;
  }

  function cleanupScrollReveal() {
    if (revealSweepTimer) {
      clearTimeout(revealSweepTimer);
      revealSweepTimer = null;
    }
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }
    if (twObserver) {
      twObserver.disconnect();
      twObserver = null;
    }
    if (revealScrollCleanup) {
      revealScrollCleanup();
      revealScrollCleanup = null;
    }
    typewriterTimers.forEach((id) => clearTimeout(id));
    typewriterTimers.clear();
  }

  function clamp01(v) {
    return Math.min(1, Math.max(0, v));
  }

  function showToast(message) {
    const el = document.getElementById('toast-msg');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function copyText(text, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(msg),
        () => showToast('Không thể sao chép tự động')
      );
    } else {
      showToast('Trình duyệt không hỗ trợ sao chép nhanh');
    }
  }

  function setButtonIconLabel(btn, iconName, label, iconSize) {
    btn.innerHTML = `${icon(iconName, iconSize || 14)}<span>${escapeHtml(label)}</span>`;
  }

  /* ========================================================================
     1. MODALS (Lightbox, Ebook Reader, Media Player)
     ======================================================================== */
  const modalBackdrop = document.getElementById('modal-backdrop');
  const modalContent = document.getElementById('modal-content');
  const modalCloseBtn = document.getElementById('modal-close-btn');

  function openModal(html, options) {
    if (!modalBackdrop || !modalContent) return;
    if (!modalBackdrop.classList.contains('open')) {
      lastFocusedEl = document.activeElement;
    }
    activeLightboxNav = (options && options.lightboxNav) || null;
    modalContent.innerHTML = html;
    modalBackdrop.classList.add('open');
    modalBackdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (modalCloseBtn && typeof modalCloseBtn.focus === 'function') {
      modalCloseBtn.focus({ preventScroll: true });
    }
  }

  function closeModal() {
    if (!modalBackdrop || !modalBackdrop.classList.contains('open')) return;
    stopLogoVoice();
    stopSpeech();
    modalBackdrop.classList.remove('open');
    modalBackdrop.setAttribute('aria-hidden', 'true');
    activeLightboxNav = null;
    modalContent.replaceChildren();
    if (!isDrawerOpen()) {
      document.body.style.overflow = '';
    }
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function' && lastFocusedEl.isConnected) {
      lastFocusedEl.focus({ preventScroll: true });
    }
    lastFocusedEl = null;
  }

  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
  }

  function openPhotoLightbox(items, startIdx) {
    if (!items || !items.length) return;
    let idx = ((startIdx % items.length) + items.length) % items.length;
    const g = items[idx];
    if (!g) return;
    const hasMultiple = items.length > 1;
    const safeImg = escapeHtml(g.imgSrc || Cham.blank);

    openModal(
      `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px;padding-right:42px;">
          <span class="card-tag" style="margin:0;">${escapeHtml(g.tag || 'Tư liệu triển lãm CHẠM')}</span>
          ${hasMultiple ? `<span style="font-size:0.8rem;font-weight:600;color:var(--ink-muted);font-variant-numeric:tabular-nums;">${idx + 1} / ${items.length}</span>` : ''}
        </div>
        <h2 style="font-family:var(--font-display);font-size:1.75rem;color:var(--crimson);margin-bottom:14px;line-height:1.2;">${escapeHtml(g.title)}</h2>
        ${safeImg ? `
          <div style="border-radius:4px;overflow:hidden;margin-bottom:14px;background:var(--paper-alt);border:1px solid var(--line-strong);">
            <img src="${safeImg}" alt="${escapeHtml(g.title)}" style="width:100%;max-height:460px;object-fit:contain;display:block;margin:0 auto;" />
          </div>
        ` : ''}
        <p style="color:var(--ink-secondary);margin-bottom:18px;line-height:1.68;">${escapeHtml(g.desc || '')}</p>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          ${hasMultiple
            ? `<button type="button" class="btn btn-outline-bronze" id="lb-prev">${icon('chevronLeft', 16)}<span>Ảnh trước</span></button>`
            : '<span></span>'}
          <button type="button" class="mini-action-btn" id="lb-copy-link">${icon('copy', 14)}<span>Sao chép liên kết</span></button>
          ${hasMultiple
            ? `<button type="button" class="btn btn-bronze" id="lb-next"><span>Ảnh tiếp</span>${icon('chevronRight', 16)}</button>`
            : '<span></span>'}
        </div>
      `,
      hasMultiple
        ? {
            lightboxNav: {
              prev: () => openPhotoLightbox(items, idx - 1),
              next: () => openPhotoLightbox(items, idx + 1)
            }
          }
        : undefined
    );

    const prevEl = modalContent.querySelector('#lb-prev');
    const nextEl = modalContent.querySelector('#lb-next');
    const copyEl = modalContent.querySelector('#lb-copy-link');
    if (prevEl) prevEl.addEventListener('click', () => openPhotoLightbox(items, idx - 1));
    if (nextEl) nextEl.addEventListener('click', () => openPhotoLightbox(items, idx + 1));
    if (copyEl) copyEl.addEventListener('click', () => copyText(window.location.href, 'Đã sao chép liên kết'));
  }

  function openEbookModal() {
    const d1 = window.CHAM_DATA && window.CHAM_DATA.hocThoVan && window.CHAM_DATA.hocThoVan.bands.find(b=>b.type==='ebook-intro');
    if (!d1 || !d1.ebookChapters || !d1.ebookChapters.length) {
      openModal('<h2>Sách điện tử</h2><p>Chưa có chương sách được đăng.</p>');return;
    }
    let chapIdx = 0;

    function renderEbook() {
      const chap = d1.ebookChapters[chapIdx];
      openModal(`
        <span class="card-tag">Ebook Học liệu số Ngữ văn 12</span>
        <h2 style="font-family:var(--font-display);font-size:1.75rem;color:var(--crimson);margin-bottom:14px;padding-right:38px;line-height:1.2;">${escapeHtml(d1.ebookTitle)}</h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px;" role="tablist" aria-label="Chọn chương Ebook">
          ${d1.ebookChapters.map((_, i) => `
            <button type="button" class="tp-pill ${i === chapIdx ? 'active' : ''}" data-ebook-chap="${i}" role="tab" aria-selected="${i === chapIdx ? 'true' : 'false'}">
              Chương ${i + 1}
            </button>
          `).join('')}
        </div>
        <div style="border-top:1.5px solid var(--line-strong);padding-top:18px;">
          <h3 style="font-family:var(--font-display);font-size:1.35rem;font-weight:600;color:var(--ink-primary);margin-bottom:8px;">${escapeHtml(chap.title)}</h3>
          <p style="font-size:0.98rem;line-height:1.8;color:var(--ink-secondary);">${escapeHtml(chap.body)}</p>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:18px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline-bronze" id="eb-prev" ${chapIdx === 0 ? 'disabled style="opacity:0.4;cursor:not-allowed;"' : ''}>${icon('chevronLeft', 16)}<span>Chương trước</span></button>
          <span style="font-size:0.82rem;color:var(--ink-muted);font-variant-numeric:tabular-nums;">${chapIdx + 1} / ${d1.ebookChapters.length}</span>
          <button type="button" class="btn btn-bronze" id="eb-next" ${chapIdx === d1.ebookChapters.length - 1 ? 'disabled style="opacity:0.4;cursor:not-allowed;"' : ''}><span>Chương tiếp</span>${icon('chevronRight', 16)}</button>
        </div>
      `);

      modalContent.querySelectorAll('[data-ebook-chap]').forEach((btn) => {
        btn.addEventListener('click', () => {
          chapIdx = Number(btn.getAttribute('data-ebook-chap'));
          renderEbook();
        });
      });
      const prev = modalContent.querySelector('#eb-prev');
      const next = modalContent.querySelector('#eb-next');
      if (prev) prev.addEventListener('click', () => { if (chapIdx > 0) { chapIdx--; renderEbook(); } });
      if (next) next.addEventListener('click', () => { if (chapIdx < d1.ebookChapters.length - 1) { chapIdx++; renderEbook(); } });
    }

    renderEbook();
  }

  /* ========================================================================
     2. REUSABLE 3D VIEWER SHELL & CONTROLS
     ======================================================================== */
  function render3DViewerHTML(prefix, modelKeys, defaultKey) {
    const metaMap = window.CHAM_DATA.site.modelMeta;
    const meta = metaMap[defaultKey] || { name: defaultKey, desc: '' };
    const touchFirst = isTouchFirstDevice();
    const initialInteractive = !touchFirst;
    const hintText = touchFirst
      ? 'Chạm "Chạm xoay 3D" để xoay mô hình • Cuộn trang bình thường khi đã khóa'
      : 'Kéo chuột để xoay mô hình • Dùng nút + / − để thu phóng';

    return `
      <div class="viewer-3d-shell" id="${escapeHtml(prefix)}-3d-shell">
        <div class="viewer-3d-toolbar">
          <div class="viewer-3d-tabs" id="${escapeHtml(prefix)}-3d-tabs" role="group" aria-label="Chọn mô hình 3D">
            ${modelKeys.map((k) => {
              const m = metaMap[k] || { name: k };
              const isActive = k === defaultKey;
              return `
                <button type="button" class="viewer-tab-btn ${isActive ? 'active' : ''}" data-model="${escapeHtml(k)}" aria-pressed="${isActive ? 'true' : 'false'}">
                  ${escapeHtml(m.name)}
                </button>
              `;
            }).join('')}
          </div>
          <div class="viewer-3d-controls">
            <button type="button" class="viewer-ctrl-btn" id="${escapeHtml(prefix)}-3d-zoom-out" aria-label="Thu nhỏ mô hình" title="Thu nhỏ">${icon('minus', 14)}</button>
            <button type="button" class="viewer-ctrl-btn" id="${escapeHtml(prefix)}-3d-zoom-in" aria-label="Phóng to mô hình" title="Phóng to">${icon('plus', 14)}</button>
            <button type="button" class="viewer-ctrl-btn viewer-touch-lock ${initialInteractive ? 'active is-unlocked' : ''}" id="${escapeHtml(prefix)}-3d-lock" aria-pressed="${initialInteractive ? 'true' : 'false'}" style="display:inline-flex;align-items:center;gap:6px;">
              ${icon(initialInteractive ? 'hand' : 'lock', 14)}<span>${initialInteractive ? 'Khóa xoay' : 'Chạm xoay 3D'}</span>
            </button>
            <button type="button" class="viewer-ctrl-btn" id="${escapeHtml(prefix)}-3d-spin" aria-pressed="true" style="display:inline-flex;align-items:center;gap:6px;">
              ${icon('pause', 14)}<span>Tạm dừng xoay</span>
            </button>
            <button type="button" class="viewer-ctrl-btn" id="${escapeHtml(prefix)}-3d-reset" aria-label="Đặt lại góc nhìn" style="display:inline-flex;align-items:center;gap:6px;">
              ${icon('reset', 14)}<span>Đặt lại góc</span>
            </button>
          </div>
        </div>
        <div class="viewer-3d-canvas-wrap ${initialInteractive ? 'is-interactive' : 'touch-locked'}" id="${escapeHtml(prefix)}-3d-canvas"></div>
        <div class="viewer-3d-info">
          <div class="model-recording">${recordingPlayer(meta)}</div>
          <span id="${escapeHtml(prefix)}-3d-info-text">${escapeHtml(meta.name)} — ${escapeHtml(meta.desc)}</span>
          <span id="${escapeHtml(prefix)}-3d-hint" style="opacity:0.78;font-size:0.78rem;">${escapeHtml(hintText)}</span>
        </div>
      </div>
    `;
  }

  function wire3DViewer(prefix, defaultKey) {
    const el=document.getElementById(prefix+'-3d-canvas');
    if(!el)return;
    const tabs=document.getElementById(prefix+'-3d-tabs');
    const select=key=>{
      if(!window.CHAM_DATA.site.modelMeta[key])return;
      defaultKey=key;
      for(const tab of tabs.children) {
        tab.classList.toggle('active',tab.dataset.model===key);
        tab.setAttribute('aria-pressed',String(tab.dataset.model===key));
      }
      const model=window.CHAM_DATA.site.modelMeta[key];
      const {name,desc}=model;
      const sound=el.parentElement.querySelector('.model-recording');
      sound.querySelector('audio')?.pause();
      sound.innerHTML=recordingPlayer(model);
      document.getElementById(prefix+'-3d-info-text').textContent=name+' — '+desc;
      active3DController?.switchModel(key);
      if(active3DController)syncSpinUI(prefix,active3DController.isAutoRotating());
    };
    tabs.onclick=e=>{const tab=e.target.closest('[data-model]');if(tab)select(tab.dataset.model);};
    tabs.addEventListener('select-model',e=>select(e.detail));
    const version=routeVersion;
    const observer=new IntersectionObserver(async entries=>{
      if(!entries.some(e=>e.isIntersecting))return;
      observer.disconnect();
      try {
        await loadScript('assets/vendor/three.min.js');
        await loadScript('js/three-models.js');
        if(version!==routeVersion||!el.isConnected)return;
        mount3DViewer(prefix,defaultKey);
      } catch {if(el.isConnected)el.textContent='Chưa tải được mô hình. Hãy tải lại trang để thử lại.';}
    },{rootMargin:'250px'});
    observer.observe(el);lazyObservers.push(observer);
  }
  function syncSpinUI(prefix,isRotating) {
    const spinBtn=document.getElementById(prefix+'-3d-spin');
    if(!spinBtn)return;
    spinBtn.setAttribute('aria-pressed',String(isRotating));
    setButtonIconLabel(spinBtn,isRotating?'pause':'play',isRotating?'Tạm dừng xoay':'Tự xoay',14);
  }
  function mount3DViewer(prefix, defaultKey) {
    cleanupActive3D();
    if (!window.CHAM_3D || typeof window.CHAM_3D.mountViewer !== 'function') return null;

    const canvasWrap = document.getElementById(`${prefix}-3d-canvas`);
    const ctrl = window.CHAM_3D.mountViewer(`${prefix}-3d-canvas`, defaultKey,loadScript);
    active3DController = ctrl;

    const lockBtn = document.getElementById(`${prefix}-3d-lock`);
    const spinBtn = document.getElementById(`${prefix}-3d-spin`);
    const zoomInBtn = document.getElementById(`${prefix}-3d-zoom-in`);
    const zoomOutBtn = document.getElementById(`${prefix}-3d-zoom-out`);
    const resetBtn = document.getElementById(`${prefix}-3d-reset`);

    function syncLockUI(isInteractive) {
      if (canvasWrap) {
        canvasWrap.classList.toggle('is-interactive', isInteractive);
        canvasWrap.classList.toggle('touch-locked', !isInteractive);
      }
      if (lockBtn) {
        lockBtn.classList.toggle('active', isInteractive);
        lockBtn.classList.toggle('is-unlocked', isInteractive);
        lockBtn.setAttribute('aria-pressed', isInteractive ? 'true' : 'false');
        setButtonIconLabel(lockBtn, isInteractive ? 'hand' : 'lock', isInteractive ? 'Khóa xoay' : 'Chạm xoay 3D', 14);
      }
    }

    if (ctrl) {
      if (typeof ctrl.isInteractive === 'function') syncLockUI(ctrl.isInteractive());
      if (typeof ctrl.isAutoRotating === 'function') syncSpinUI(prefix,ctrl.isAutoRotating());
    } else {
      [zoomInBtn, zoomOutBtn, lockBtn, spinBtn, resetBtn].forEach((b) => {
        if (b) b.disabled = true;
      });
    }

    if (zoomInBtn && ctrl) {
      zoomInBtn.addEventListener('click', () => ctrl.zoomIn());
    }
    if (zoomOutBtn && ctrl) {
      zoomOutBtn.addEventListener('click', () => ctrl.zoomOut());
    }
    if (lockBtn && ctrl) {
      lockBtn.addEventListener('click', () => {
        const next = ctrl.setInteractive(!ctrl.isInteractive());
        syncLockUI(next);
      });
    }
    if (spinBtn && ctrl) {
      spinBtn.addEventListener('click', () => {
        const next = ctrl.toggleAutoRotate();
        syncSpinUI(prefix,next);
      });
    }
    if (resetBtn && ctrl) {
      resetBtn.addEventListener('click', () => ctrl.resetView());
    }

    return ctrl;
  }

  /* ========================================================================
     3. OFFICIAL CHANNELS
     ======================================================================== */
  function getChannelIconSVG(id) {
    const icons = {
      youtube: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>',
      spotify: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M12 0a12 12 0 1 0 12 12A12 12 0 0 0 12 0zm5.5 17.3a.75.75 0 0 1-1.03.25c-2.82-1.72-6.37-2.11-10.56-1.15a.75.75 0 1 1-.33-1.46c4.58-1.05 8.5-.6 11.67 1.33a.75.75 0 0 1 .25 1.03zm1.47-3.26a.94.94 0 0 1-1.29.31c-3.23-1.98-8.15-2.56-11.96-1.4a.94.94 0 0 1-.54-1.8c4.36-1.32 9.78-.68 13.48 1.6a.94.94 0 0 1 .31 1.29zm.13-3.4c-3.87-2.3-10.26-2.51-13.95-1.39a1.12 1.12 0 1 1-.65-2.15c4.24-1.29 11.3-1.04 15.75 1.6a1.12 1.12 0 0 1-1.15 1.94z"/></svg>',
      tiktok: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2 6.34 6.34 0 0 0 9.49 21.5a6.34 6.34 0 0 0 6.34-6.34V8.73a8.2 8.2 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.16z"/></svg>',
      facebook: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.41 0 12.07c0 6.02 4.39 11.01 10.13 11.93v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.8-4.69 4.55-4.69 1.32 0 2.7.24 2.7.24v2.97h-1.52c-1.5 0-1.96.93-1.96 1.89v2.26h3.34l-.53 3.49h-2.81V24C19.61 23.08 24 18.09 24 12.07z"/></svg>'
    };
    return icons[id] || '';
  }

  function renderChannelsGridHTML() {
    const channels = (window.CHAM_DATA && window.CHAM_DATA.channels) || [];
    return `
      <div class="channels-grid">
        ${channels.map((ch) => {
          const href = safeUrl(ch.url) || '#';
          return `
            <a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" class="channel-card">
              <div class="channel-head">
                <div class="channel-icon-badge" aria-hidden="true">
                  ${getChannelIconSVG(ch.id)}
                </div>
                <div>
                  <div class="channel-name">${escapeHtml(ch.name)}</div>
                  <div class="channel-handle">${escapeHtml(ch.handle)}</div>
                </div>
              </div>
              <p class="channel-desc">${escapeHtml(ch.desc)}</p>
              <span class="channel-link-cta"><span>Truy cập kênh</span><span class="channel-cta-arrow" aria-hidden="true">→</span></span>
            </a>
          `;
        }).join('')}
      </div>
    `;
  }

  /* ========================================================================
     4. EDITORIAL TABLE HELPER (Responsive stacked labeled cards on mobile)
     ======================================================================== */
  function renderEditorialTableHTML(tableData, rowMapper) {
    if (!tableData || !tableData.columns || !tableData.rows || !tableData.rows.length) return '';
    return `
      <div class="editorial-table-wrap" style="margin-top:24px;">
        <table class="editorial-table">
          ${tableData.caption ? `<caption class="sr-only">${escapeHtml(tableData.caption)}</caption>` : ''}
          <thead>
            <tr>
              ${tableData.columns.map((col) => `<th scope="col">${escapeHtml(col)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${tableData.rows.map((row) => rowMapper(row, tableData.columns)).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  /* ========================================================================
     5. HOME PAGE
     ======================================================================== */
  function openLogoStoryModal() {
    const story = window.CHAM_DATA && window.CHAM_DATA.brand && window.CHAM_DATA.brand.logoStory;
    if (!story) return;

    stopLogoVoice();
    stopSpeech();

    const voiceBarHTML = story.audioSrc
      ? `
        <div class="logo-voice-bar" id="logo-voice-bar">
          <button type="button" class="btn btn-bronze logo-voice-btn" id="logo-voice-btn" aria-pressed="false">
            ${icon('volume', 15)}<span>Nghe đọc</span>
          </button>
          <button type="button" class="mini-action-btn logo-voice-replay" id="logo-voice-replay-btn" title="Nghe lại từ đầu">
            ${icon('rotate', 13)}<span>Nghe lại</span>
          </button>
          <div class="logo-voice-meta">
            <div class="logo-voice-track" aria-hidden="true"><span class="logo-voice-fill" id="logo-voice-fill"></span></div>
            <span class="logo-voice-time" id="logo-voice-time">0:00</span>
          </div>
        </div>
      `
      : '';

    openModal(`
      <div class="logo-story-modal">
        <div class="logo-story-header">
          <img class="logo-story-logo" src="${escapeHtml(window.CHAM_DATA.site.home.logoSrc || Cham.blank)}" alt="Biểu trưng CHẠM" width="112" height="109" />
          <div>
            <h2>${escapeHtml(story.title)}</h2>
            <p>${escapeHtml(story.buttonLabel)}</p>
          </div>
        </div>
        ${voiceBarHTML}
        <p class="logo-story-lead">${escapeHtml(story.intro)}</p>
        <div class="logo-story-list">
          ${(story.pillars || []).map((item) => `
            <div class="logo-story-item">
              <strong>${escapeHtml(item.label)}</strong>
              <p>${escapeHtml(item.desc)}</p>
            </div>
          `).join('')}
        </div>
      </div>
    `);

    if (!story.audioSrc) return;

    const audio = new Audio(story.audioSrc);
    audio.preload = 'auto';
    logoVoiceAudio = audio;

    const playBtn = document.getElementById('logo-voice-btn');
    const replayBtn = document.getElementById('logo-voice-replay-btn');
    const fillEl = document.getElementById('logo-voice-fill');
    const timeEl = document.getElementById('logo-voice-time');

    function fmtTime(sec) {
      const s = Number.isFinite(sec) && sec > 0 ? Math.floor(sec) : 0;
      return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    }

    function syncVoiceUI(isPlaying) {
      if (playBtn) {
        playBtn.classList.toggle('is-playing', isPlaying);
        playBtn.setAttribute('aria-pressed', isPlaying ? 'true' : 'false');
        setButtonIconLabel(playBtn, isPlaying ? 'pause' : 'volume', isPlaying ? 'Dừng đọc' : 'Nghe đọc', 15);
      }
    }

    function syncProgress() {
      const cur = audio.currentTime || 0;
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
      if (fillEl) fillEl.style.width = dur ? `${Math.min(100, (cur / dur) * 100).toFixed(1)}%` : '0%';
      if (timeEl) timeEl.textContent = dur ? `${fmtTime(cur)} / ${fmtTime(dur)}` : fmtTime(cur);
    }

    audio.addEventListener('play', () => syncVoiceUI(true));
    audio.addEventListener('pause', () => syncVoiceUI(false));
    audio.addEventListener('ended', () => {
      syncVoiceUI(false);
      syncProgress();
    });
    audio.addEventListener('loadedmetadata', syncProgress);
    audio.addEventListener('timeupdate', syncProgress);

    if (playBtn) {
      playBtn.addEventListener('click', () => {
        if (audio.paused) {
          if (audio.ended || (Number.isFinite(audio.duration) && audio.currentTime >= audio.duration - 0.1)) {
            audio.currentTime = 0;
          }
          audio.play().catch(() => syncVoiceUI(false));
        } else {
          audio.pause();
        }
      });
    }

    if (replayBtn) {
      replayBtn.addEventListener('click', () => {
        audio.currentTime = 0;
        syncProgress();
        audio.play().catch(() => syncVoiceUI(false));
      });
    }

    // Auto-play narration immediately when opening Logo Story (user gesture)
    audio.addEventListener('error',()=>{if(logoVoiceAudio===audio)showToast('Không mở được bản thuyết minh. Hãy kiểm tra tệp âm thanh.');});
    if (!isPreview && story.autoPlay!==false) audio.play().catch(() => syncVoiceUI(false));
  }

  function renderHome() {
    const home = window.CHAM_DATA.site.home;
    const { brand, homeIntro, exploreCards, homeGallery } = window.CHAM_DATA;
    const galleryItems = homeGallery || [];
    const logoStory = brand.logoStory || {};
    const emblemLabel = logoStory.buttonLabel || 'Biểu trưng CHẠM: Sách mở tri thức – Sen vàng di sản – Bến Nhà Rồng lịch sử – Điểm chạm số';

    const poemLinesHTML = String(brand.poem || '')
      .split('\n')
      .map((line, i) => `<span class="hero-poem-line" style="animation-delay:${i * 90}ms">${escapeHtml(line)}</span>`)
      .join('');

    appMain.innerHTML = `
      <!-- 1. SUNLIT DÓ-PAPER HERO -> SINGLE-LOGO SCROLL WELCOME -->
      <section class="opening-edition opening-scroll-stage" id="home-opening-stage">
        <div class="opening-sticky" id="home-opening-sticky">
          <div class="hero-bg-loop" aria-hidden="true">
            <div class="hero-bg-slide hero-bg-slide-1" style="background-image:url('${escapeHtml(home.backgrounds[0] || Cham.blank)}')"></div>
            <div class="hero-bg-slide hero-bg-slide-2" style="background-image:url('${escapeHtml(home.backgrounds[1] || Cham.blank)}')"></div>
            <div class="hero-bg-slide hero-bg-slide-3" style="background-image:url('${escapeHtml(home.backgrounds[2] || Cham.blank)}')"></div>
            <div class="hero-bg-slide hero-bg-slide-4" style="background-image:url('${escapeHtml(home.backgrounds[3] || Cham.blank)}')"></div>
            <div class="hero-bg-veil"></div>
          </div>
          <div class="opening-welcome-aura" id="hero-welcome-aura" aria-hidden="true"></div>
          <div class="opening-welcome-rings" id="hero-welcome-rings" aria-hidden="true">
            <span class="welcome-ring welcome-ring-outer"></span>
            <span class="welcome-ring welcome-ring-inner"></span>
          </div>
          <div class="container opening-grid" id="hero-opening-grid">
            <div class="opening-copy" id="hero-copy-col">
              ${brand.kicker ? `<p class="opening-kicker">${escapeHtml(brand.kicker)}</p>` : ''}
              <div class="opening-lockup">
                <img class="opening-logo-img" src="${escapeHtml(home.logoSrc || Cham.blank)}" alt="" width="66" height="64" aria-hidden="true" />
                <h1 class="opening-title">${escapeHtml(brand.name)}</h1>
              </div>
              ${brand.slogan ? `<p class="opening-slogan">${escapeHtml(brand.slogan)}</p>` : ''}
              <div class="opening-poem">${poemLinesHTML}</div>
              <div class="opening-actions">
                <a href="#loi-bac" class="btn btn-opening-gold">${escapeHtml(home.actions[0])}</a>
                <a href="#khong-gian-truong-em" class="btn btn-opening-gold">${escapeHtml(home.actions[1])}</a>
                <a href="#ban-do-diem-cham" class="btn btn-opening-gold">${escapeHtml(home.actions[2])}</a>
                <a href="#ket-noi" class="btn btn-opening-gold">${escapeHtml(home.actions[3])}</a>
              </div>
            </div>

            <div class="opening-emblem-stage" id="hero-emblem-col">
              <div class="opening-emblem-slot" id="hero-emblem-slot">
                <button type="button" class="opening-emblem-btn" id="hero-logo-btn" aria-label="Mở bài thuyết minh Biểu trưng CHẠM">
                  <span class="opening-emblem-inner">
                    <span class="emblem-finger-cue" id="hero-finger-cue" aria-hidden="true">Thuyết Minh Logo</span>
                    <span class="emblem-ripple emblem-ripple-1" aria-hidden="true"></span>
                    <span class="emblem-ripple emblem-ripple-2" aria-hidden="true"></span>
                    <img class="opening-logo-hero" src="${escapeHtml(home.logoSrc || Cham.blank)}" alt="Biểu trưng CHẠM" width="640" height="623" />
                    <span class="emblem-sheen" aria-hidden="true"></span>
                  </span>
                </button>
              </div>
              <button type="button" class="opening-emblem-trigger" id="hero-logo-story-btn">${escapeHtml(emblemLabel)}</button>
            </div>
          </div>

          <div class="opening-welcome-copy" id="hero-welcome-copy">
            <p class="welcome-kicker">${escapeHtml(home.welcomeKicker)}</p>
            <h2 class="welcome-greeting" aria-label="${escapeHtml(home.greeting)}">
              <span class="tw-ghost" aria-hidden="true">${escapeHtml(home.greeting)}</span>
              <span class="tw-live" aria-hidden="true"><span id="welcome-greeting-typed"></span><span class="tw-caret is-done" id="welcome-caret"></span></span>
            </h2>
            <p class="welcome-sub">${escapeHtml(home.welcomeLead)}</p>
            <a href="#home-explore-section" class="welcome-scroll-cue" id="welcome-scroll-cue">
              <span>${escapeHtml(home.exploreTitle)}</span>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
            </a>
          </div>
        </div>
      </section>

      <!-- 2. KHÁM PHÁ KHÔNG GIAN CHẠM (2×3 Panoramic Exhibition Plates) -->
      <section class="section-block band-alt" id="home-explore-section">
        <div class="container">
          <div class="section-header">
            <h2 data-typewriter>${escapeHtml(home.exploreTitle)}</h2>
            <p class="section-lead" data-reveal="up">${escapeHtml(home.exploreLead)}</p>
          </div>

          <div class="chapters-panoramic-grid">
            ${(exploreCards || []).map((c) => `
              <a href="#${escapeHtml(c.id)}" class="chapter-banner-card" data-reveal="scale">
                <div class="chapter-banner-media">
                  <img src="${escapeHtml(c.imgSrc || Cham.blank)}" alt="${escapeHtml(c.title)}" loading="lazy" />
                </div>
                <div class="chapter-banner-foot">
                  <div class="chapter-banner-info">
                    <h3>${escapeHtml(c.title)}</h3>
                    <p>${escapeHtml(c.desc)}</p>
                  </div>
                  <span class="link-editorial chapter-banner-cta">${escapeHtml(c.cta)}</span>
                </div>
              </a>
            `).join('')}
          </div>
        </div>
      </section>

      <!-- 3. LỜI NGỎ & GIÁ TRỊ CHẠM (Open 2-Column Magazine Essay) -->
      <section class="section-block" id="home-intro">
        <div class="container">
          <div class="manifesto-grid">
            <div class="manifesto-prose" data-reveal="left">
              <h2 data-typewriter>${escapeHtml(homeIntro.title)}</h2>
              ${(homeIntro.paragraphs || []).map((p, i) => `
                <p class="${i === 0 ? 'editorial-dropcap' : ''}">${escapeHtml(p)}</p>
              `).join('')}
              <p class="manifesto-slogan">${escapeHtml(brand.slogan)}</p>
              <div class="manifesto-links">
                <a href="#hoc-tho-van" class="link-editorial">Kho học liệu Ngữ văn 12</a>
                <a href="#khong-gian-truong-em" class="link-editorial">Trường Em</a>
                <a href="#ket-noi" class="link-editorial">Kết nối &amp; Gửi bài</a>
              </div>
            </div>
            <div class="manifesto-aside">
              <div class="editorial-notes-list">
                ${(homeIntro.highlights || []).map((h) => `
                  <div class="editorial-note" data-reveal="right">
                    <strong>${escapeHtml(h.title)}</strong>
                    <p>${escapeHtml(h.desc)}</p>
                  </div>
                `).join('')}
              </div>
              <figure class="manifesto-art-card" id="intro-art-card" data-reveal="scale" role="button" tabindex="0" aria-label="Phóng to tranh minh họa Không gian học tập số CHẠM">
                <img src="${escapeHtml(home.introImage || Cham.blank)}" alt="Không gian học tập số CHẠM – Vần thơ của Bác vần thơ thép, mà vẫn mênh mông, bát ngát tình" loading="lazy" />
              </figure>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. ${escapeHtml(home.galleryTitle)} (Asymmetric Photo Mosaic) -->
      <section class="section-block band-alt" id="home-gallery">
        <div class="container">
          <div class="section-header">
            <h2 data-typewriter>${escapeHtml(home.galleryTitle)}</h2>
            <p class="section-lead" data-reveal="up">${escapeHtml(home.galleryLead)}</p>
          </div>
          <div class="photo-mosaic">
            ${galleryItems.length?'':Reading.placeholder()}
            ${galleryItems.map((g, idx) => `
              <figure class="mosaic-tile ${escapeHtml(g.cls || '')}" data-reveal="scale" role="button" tabindex="0" data-mosaic-idx="${idx}" aria-label="Xem ảnh ${escapeHtml(g.title)}">
                <img src="${escapeHtml(g.imgSrc || Cham.blank)}" alt="${escapeHtml(g.title)}" loading="lazy" />
                <figcaption class="mosaic-overlay">
                  <span class="mosaic-meta">${escapeHtml(g.tag)}</span>
                  <span class="mosaic-title">${escapeHtml(g.title)}</span>
                </figcaption>
              </figure>
            `).join('')}
          </div>
        </div>
      </section>

      <!-- 5. MÔ HÌNH 3D DI SẢN THÀNH PHỐ BÁC (Dark Bronze-Umber Chamber) -->
      <section class="section-block chamber-band" id="home-models">
        <div class="container">
          <div class="chamber-header">
            <h2 data-typewriter>${escapeHtml(home.modelsTitle)}</h2>
            <p data-reveal="up">${escapeHtml(home.modelsLead)}</p>
          </div>
          <div data-reveal="up">
            ${render3DViewerHTML('home', home.models, home.defaultModel)}
          </div>
        </div>
      </section>

      <!-- 6. ${escapeHtml(home.channelsTitle)} (4-Column Hairline Directory) -->
      <section class="section-block" id="home-channels">
        <div class="container">
          <div class="section-header">
            <h2 data-typewriter>${escapeHtml(home.channelsTitle)}</h2>
            <p class="section-lead" data-reveal="up">${escapeHtml(home.channelsLead)}</p>
          </div>
          ${renderChannelsGridHTML()}
        </div>
      </section>
    `;

    ['hero-logo-btn', 'hero-logo-story-btn'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener('click', openLogoStoryModal);
    });

    const welcomeCue = document.getElementById('welcome-scroll-cue');
    if (welcomeCue) {
      welcomeCue.addEventListener('click', (e) => {
        const target = document.getElementById('home-explore-section');
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      });
    }

    const heroLogoBtn = document.getElementById('hero-logo-btn');
    const canHoverTilt = window.matchMedia && window.matchMedia('(hover: hover)').matches;
    if (heroLogoBtn && canHoverTilt && !prefersReducedMotion()) {
      heroLogoBtn.addEventListener('pointermove', (e) => {
        const rect = heroLogoBtn.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        heroLogoBtn.style.setProperty('--tilt-y', `${(px * 12).toFixed(2)}deg`);
        heroLogoBtn.style.setProperty('--tilt-x', `${(-py * 12).toFixed(2)}deg`);
      });
      heroLogoBtn.addEventListener('pointerleave', () => {
        heroLogoBtn.style.setProperty('--tilt-x', '0deg');
        heroLogoBtn.style.setProperty('--tilt-y', '0deg');
      });
    }

    const introArtCard = document.getElementById('intro-art-card');
    if (introArtCard) {
      const openIntroArt = () =>
        openPhotoLightbox(
          [
            {
              tag: 'Không gian học tập số CHẠM',
              title: '“Vần thơ của Bác vần thơ thép – Mà vẫn mênh mông, bát ngát tình”',
              desc: 'Minh họa không gian học tập Ngữ văn và sáng tạo đa phương tiện của học sinh THPT Thành phố Bác.',
              imgSrc: home.introImage
            }
          ],
          0
        );
      introArtCard.addEventListener('click', openIntroArt);
      introArtCard.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openIntroArt();
        }
      });
    }

    appMain.querySelectorAll('.mosaic-tile').forEach((tile) => {
      const idx = Number(tile.getAttribute('data-mosaic-idx'));
      tile.addEventListener('click', () => openPhotoLightbox(galleryItems, idx));
      tile.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openPhotoLightbox(galleryItems, idx);
        }
      });
    });

    wire3DViewer('home', home.defaultModel);
    initHomeWelcomeScroll();
  }

  function initHomeWelcomeScroll() {
    if (cleanupWelcomeScroll) {
      cleanupWelcomeScroll();
      cleanupWelcomeScroll = null;
    }
    const stage = document.getElementById('home-opening-stage');
    if (!stage) return;

    const sticky = document.getElementById('home-opening-sticky');
    const copyCol = document.getElementById('hero-copy-col');
    const copyNodes = copyCol ? Array.from(copyCol.children) : [];
    const heroLogoBtn = document.getElementById('hero-logo-btn');
    const fingerCue = document.getElementById('hero-finger-cue');
    const storyBtn = document.getElementById('hero-logo-story-btn');
    const welcomeAura = document.getElementById('hero-welcome-aura');
    const welcomeRings = document.getElementById('hero-welcome-rings');
    const welcomeCopy = document.getElementById('hero-welcome-copy');
    const sub = welcomeCopy ? welcomeCopy.querySelector('.welcome-sub') : null;
    const cue = document.getElementById('welcome-scroll-cue');
    const typedEl = document.getElementById('welcome-greeting-typed');
    const caret = document.getElementById('welcome-caret');
    const exploreSection = document.getElementById('home-explore-section');
    const exploreInner = exploreSection ? exploreSection.querySelector('.container') : null;
    const headerEl = document.querySelector('.site-header');
    const phrase = window.CHAM_DATA.site.home.greeting;

    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
    const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

    function resetBtnInline() {
      if (!heroLogoBtn) return;
      heroLogoBtn.style.position = '';
      heroLogoBtn.style.left = '';
      heroLogoBtn.style.top = '';
      heroLogoBtn.style.width = '';
      heroLogoBtn.style.zIndex = '';
      heroLogoBtn.style.margin = '';
      heroLogoBtn.style.transformOrigin = '';
      heroLogoBtn.style.transform = '';
      heroLogoBtn.style.opacity = '';
      heroLogoBtn.style.pointerEvents = '';
    }

    function resetExploreInline() {
      if (exploreInner) {
        exploreInner.style.transform = '';
        exploreInner.style.opacity = '';
      }
      if (exploreSection) {
        exploreSection.style.transform = '';
        exploreSection.style.opacity = '';
      }
    }

    function resetCopyInline() {
      if (copyCol) {
        copyCol.style.opacity = '';
        copyCol.style.transform = '';
        copyCol.style.pointerEvents = '';
      }
      copyNodes.forEach((node) => {
        node.style.opacity = '';
        node.style.transform = '';
        node.style.pointerEvents = '';
      });
      if (storyBtn) {
        storyBtn.style.opacity = '';
        storyBtn.style.transform = '';
        storyBtn.style.pointerEvents = '';
      }
      if (fingerCue) fingerCue.style.opacity = '';
      if (welcomeAura) {
        welcomeAura.style.top = '';
        welcomeAura.style.opacity = '';
        welcomeAura.style.transform = '';
      }
      if (welcomeRings) {
        welcomeRings.style.top = '';
        welcomeRings.style.opacity = '';
        welcomeRings.style.transform = '';
      }
      if (welcomeCopy) {
        welcomeCopy.style.top = '';
        welcomeCopy.style.opacity = '';
        welcomeCopy.style.transform = '';
        welcomeCopy.style.pointerEvents = '';
      }
      if (sub) sub.style.opacity = '';
      if (cue) {
        cue.style.opacity = '';
        cue.style.pointerEvents = '';
      }
      resetExploreInline();
      stage.classList.remove('is-centered', 'is-short-fallback');
    }

    if (isPreview || prefersReducedMotion()) {
      stage.classList.add('is-reduced');
      if (typedEl) typedEl.textContent = phrase;
      if (caret) caret.classList.add('is-done');
      resetBtnInline();
      resetExploreInline();
      return;
    }

    let isShortFallback = false;
    let rafId = null;
    let greetingShown = false;
    let greetingTimer = null;
    let greetingCaretTimer = null;
    let targetP = 0;
    let smoothP = 0;
    let lastWinW = window.innerWidth;
    let lastWinH = window.innerHeight;
    let metrics = {
      moveX: 0,
      moveY: 0,
      targetScale: 0.82
    };

    function clearGreetingTimers() {
      if (greetingTimer !== null) {
        clearTimeout(greetingTimer);
        greetingTimer = null;
      }
      if (greetingCaretTimer !== null) {
        clearTimeout(greetingCaretTimer);
        greetingCaretTimer = null;
      }
    }

    function startGreetingTypewriter() {
      clearGreetingTimers();
      greetingShown = true;
      if (!typedEl) return;
      let idx = 0;
      typedEl.textContent = '';
      if (caret) caret.classList.remove('is-done');
      const typeNext = () => {
        greetingTimer = null;
        if (!stage.isConnected || !greetingShown) return;
        idx++;
        typedEl.textContent = phrase.slice(0, idx);
        if (idx < phrase.length) {
          greetingTimer = setTimeout(typeNext, 16);
        } else if (caret) {
          greetingCaretTimer = setTimeout(() => {
            greetingCaretTimer = null;
            if (caret) caret.classList.add('is-done');
          }, 250);
        }
      };
      typeNext();
    }

    function resetGreetingTypewriter() {
      clearGreetingTimers();
      greetingShown = false;
      if (typedEl) typedEl.textContent = '';
      if (caret) caret.classList.add('is-done');
    }

    function measure() {
      if (!stage.isConnected || !heroLogoBtn) return;
      isShortFallback = window.innerHeight < 580;
      clearGreetingTimers();
      greetingShown = false;
      resetBtnInline();
      resetCopyInline();
      stage.classList.toggle('is-short-fallback', isShortFallback);

      if (isShortFallback) {
        if (typedEl) typedEl.textContent = phrase;
        if (caret) caret.classList.add('is-done');
        return;
      }

      if (!sticky) return;
      const isMobileLayout = window.innerWidth < 960;
      const btnRect = heroLogoBtn.getBoundingClientRect();
      const stickyRect = sticky.getBoundingClientRect();
      const targetCenterX = stickyRect.left + stickyRect.width / 2;
      const targetCenterY = isMobileLayout
        ? stickyRect.top + Math.min(stickyRect.height * 0.29, 205)
        : stickyRect.top + Math.min(stickyRect.height * 0.34, 280);
      const targetScale = isMobileLayout
        ? Math.min(1.0, Math.max(0.84, 178 / Math.max(130, btnRect.width)))
        : Math.min(0.76, Math.max(0.56, 272 / Math.max(220, btnRect.width)));

      metrics.moveX = targetCenterX - (btnRect.left + btnRect.width / 2);
      metrics.moveY = targetCenterY - (btnRect.top + btnRect.height / 2);
      metrics.targetScale = targetScale;

      const logoCenterRelY = Math.round(targetCenterY - stickyRect.top);
      if (welcomeRings) welcomeRings.style.top = `${logoCenterRelY}px`;
      if (welcomeAura) welcomeAura.style.top = `${logoCenterRelY}px`;

      if (welcomeCopy) {
        const scaledHalfH = (btnRect.height * targetScale) / 2;
        const logoBottomRel = targetCenterY - stickyRect.top + scaledHalfH;
        const ringRadius = isMobileLayout ? Math.min(stickyRect.width * 0.31, 118) : 0;
        const visualBottomRel = Math.max(logoBottomRel, (targetCenterY - stickyRect.top) + ringRadius);
        const copyEstH = welcomeCopy.offsetHeight || 190;
        const desiredTop = visualBottomRel + (isMobileLayout ? 20 : 16);
        const maxTop = Math.max(visualBottomRel + 12, stickyRect.height - copyEstH - 16);
        welcomeCopy.style.top = `${Math.round(Math.min(desiredTop, maxTop))}px`;
      }
    }

    function readTargets() {
      if (isShortFallback) {
        targetP = 0;
        return;
      }
      const headerH = headerEl ? headerEl.getBoundingClientRect().height : 64;
      const vh = Math.max(1, window.innerHeight - headerH);
      const stageRect = stage.getBoundingClientRect();
      targetP = clamp01((headerH - stageRect.top) / Math.max(1, stageRect.height - vh));
    }

    function renderSticky(p) {
      if (isShortFallback) return;
      const isMobileLayout = window.innerWidth < 960;
      const fadeSpan = isMobileLayout ? 0.18 : 0.24;
      const copyFade = 1 - easeInOutSine(clamp01(p / fadeSpan));
      const glide = easeInOutSine(clamp01(p / 0.34));
      const copyPointer = copyFade < 0.2 ? 'none' : '';
      const upShift = isMobileLayout ? -16 * (1 - copyFade) : -20 * (1 - copyFade);
      const downShift = isMobileLayout ? 16 * (1 - copyFade) : -20 * (1 - copyFade);

      // Directional curtain fade: top nodes move up, bottom nodes part down on mobile
      copyNodes.forEach((node) => {
        if (copyFade >= 0.999) {
          node.style.opacity = '';
          node.style.transform = '';
          node.style.pointerEvents = '';
          return;
        }
        const isBottomNode =
          isMobileLayout &&
          (node.classList.contains('opening-poem') || node.classList.contains('opening-actions'));
        const dy = isBottomNode ? downShift : upShift;
        node.style.opacity = copyFade.toFixed(3);
        node.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
        node.style.pointerEvents = copyPointer;
      });
      if (storyBtn) {
        storyBtn.style.opacity = copyFade >= 0.999 ? '' : copyFade.toFixed(3);
        storyBtn.style.transform =
          copyFade >= 0.999 ? '' : `translate3d(0, ${downShift.toFixed(1)}px, 0)`;
        storyBtn.style.pointerEvents = copyPointer;
      }
      if (fingerCue) {
        fingerCue.style.opacity = (1 - easeInOutSine(clamp01(p / 0.16))).toFixed(3);
      }

      // Full dissolve out from p=0.74 -> 0.96 so welcome reaches exact opacity 0
      const handoff = easeInOutSine(clamp01((p - 0.74) / 0.22));
      const handoffY = -36 * handoff;
      const handoffOpacity = 1 - handoff;
      const handoffScale = 1 - 0.07 * handoff;

      const auraPresence = easeOutCubic(clamp01((p - 0.14) / 0.18)) * handoffOpacity;
      const auraScale = 0.86 + 0.18 * easeOutCubic(clamp01((p - 0.14) / 0.34)) - 0.06 * handoff;
      if (welcomeAura) {
        welcomeAura.style.opacity = auraPresence.toFixed(3);
        welcomeAura.style.transform = `translate(-50%, -50%) scale(${auraScale.toFixed(3)})`;
      }
      if (welcomeRings) {
        welcomeRings.style.opacity = auraPresence.toFixed(3);
        welcomeRings.style.transform = `translate(-50%, -50%) scale(${auraScale.toFixed(3)})`;
      }

      if (heroLogoBtn) {
        const tx = metrics.moveX * glide;
        const ty = metrics.moveY * glide + handoffY;
        const sc = (1 + (metrics.targetScale - 1) * glide) * handoffScale;
        heroLogoBtn.style.transform =
          glide < 0.001 && handoff < 0.001
            ? ''
            : `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
        heroLogoBtn.style.opacity = handoffOpacity.toFixed(3);
        heroLogoBtn.style.pointerEvents = handoffOpacity < 0.15 ? 'none' : '';
      }

      if (welcomeCopy) {
        const welcomeIn = easeOutCubic(clamp01((p - 0.2) / 0.14));
        const welcomeVis = welcomeIn * handoffOpacity;
        const wSlide = (1 - welcomeIn) * 18 + handoffY;
        welcomeCopy.style.opacity = welcomeVis.toFixed(3);
        welcomeCopy.style.transform = `translate3d(-50%, ${wSlide.toFixed(2)}px, 0)`;
        welcomeCopy.style.pointerEvents = welcomeVis > 0.25 ? 'auto' : 'none';
      }

      // Smooth time-based triggered auto-typewriter (never freezes mid-word)
      if (p >= 0.2 && !greetingShown) {
        startGreetingTypewriter();
      } else if (p < 0.1 && greetingShown) {
        resetGreetingTypewriter();
      }

      if (sub) sub.style.opacity = easeOutCubic(clamp01((p - 0.24) / 0.12)).toFixed(3);
      if (cue) {
        const cueOp = easeOutCubic(clamp01((p - 0.28) / 0.12));
        cue.style.opacity = cueOp.toFixed(3);
        cue.style.pointerEvents = cueOp > 0.25 && handoffOpacity > 0.25 ? 'auto' : 'none';
      }

      // Smooth cross-dissolve transition into Section 2 (#home-explore-section)
      if (exploreInner) {
        if (p > 0.05 && p < 0.995) {
          const sec2In = easeOutCubic(clamp01((p - 0.72) / 0.26));
          exploreInner.style.transform = `translate3d(0, ${((1 - sec2In) * 32).toFixed(1)}px, 0)`;
          exploreInner.style.opacity = (0.45 + 0.55 * sec2In).toFixed(3);
        } else {
          resetExploreInline();
        }
      }

      stage.classList.toggle('is-centered', p >= 0.2 && p < 0.94);
    }

    function tick() {
      rafId = null;
      if (!stage.isConnected || isShortFallback) return;
      readTargets();
      const isMobileLayout = window.innerWidth < 960;
      const dP = targetP - smoothP;
      const lerpP = isMobileLayout
        ? (Math.abs(dP) > 0.35 ? 0.3 : 0.22)
        : (Math.abs(dP) > 0.35 ? 0.26 : 0.14);

      if (Math.abs(dP) < 0.0005) {
        smoothP = targetP;
        renderSticky(smoothP);
        return;
      }

      smoothP += dP * lerpP;
      renderSticky(smoothP);
      rafId = requestAnimationFrame(tick);
    }

    function scheduleUpdate() {
      if (isShortFallback) return;
      readTargets();
      if (rafId !== null) return;
      rafId = requestAnimationFrame(tick);
    }

    function snapAndRender() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      measure();
      readTargets();
      smoothP = targetP;
      renderSticky(smoothP);
    }

    function onResize() {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      // Ignore mobile dynamic URL-bar height shifts so animation state never snaps/resets
      if (Math.abs(nextW - lastWinW) < 2 && Math.abs(nextH - lastWinH) < 160) return;
      lastWinW = nextW;
      lastWinH = nextH;
      snapAndRender();
    }

    snapAndRender();

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('load', snapAndRender, { once: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (stage.isConnected) snapAndRender();
      });
    }

    cleanupWelcomeScroll = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      resetGreetingTypewriter();
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('load', snapAndRender);
      resetBtnInline();
      resetCopyInline();
      stage.classList.remove('is-reduced');
    };
  }

  /* ========================================================================
     6. UNIFIED CONTENT RENDERER
     ======================================================================== */
  function renderUnifiedBandPage(sectionKey, viewerPrefix) {
    const data = window.CHAM_DATA[sectionKey];
    if (!data) return;
    let pending3D = null;
    const lightboxGroups = {};

    const bandsHTML = data.bands.map((band, index) => {
      const altClass = index % 2 === 1 ? 'band-alt' : '';
      let bodyHTML = '';

      if (band.type === 'intro') {
        const introImgHTML = band.content.imgSrc
          ? `
            <figure class="intro-feature-photo" data-intro-photo-band="${escapeHtml(band.id)}" role="button" tabindex="0" aria-label="Phóng to ảnh ${escapeHtml(band.content.imgCaption || band.title)}">
              <img src="${escapeHtml(band.content.imgSrc)}" alt="${escapeHtml(band.content.imgCaption || band.title)}" loading="lazy" />
              ${band.content.imgCaption ? `<figcaption>${escapeHtml(band.content.imgCaption)}</figcaption>` : ''}
            </figure>
          `
          : Reading.placeholder();
        bodyHTML = `
          <div class="editorial-split">
            <p style="font-size:1.04rem;line-height:1.75;color:var(--ink-secondary);max-width:58ch;">${escapeHtml(band.content.lead)}</p>
            <div class="intro-aside-stack">
              ${introImgHTML}
              <div class="editorial-notes-list">
                ${(band.content.points || []).map((pt) => `
                  <div class="editorial-note"><p>${escapeHtml(pt)}</p></div>
                `).join('')}
              </div>
            </div>
          </div>
        `;
      } else if (band.type === 'ebook-intro') {
        const summaryTableHTML = band.summaryTable
          ? renderEditorialTableHTML(band.summaryTable, (row, cols) => `
              <tr class="editorial-table-row" data-scroll-to="${escapeHtml(row.bandId)}" role="button" tabindex="0" aria-label="Xem học liệu ${escapeHtml(row.title)}">
                <td data-label="${escapeHtml(cols[0])}"><strong>${escapeHtml(row.title)}</strong></td>
                <td data-label="${escapeHtml(cols[1])}">${escapeHtml(row.year)}</td>
                <td data-label="${escapeHtml(cols[2])}">${escapeHtml(row.genre)}</td>
                <td data-label="${escapeHtml(cols[3])}">${escapeHtml(row.core)}</td>
              </tr>
            `)
          : '';

        bodyHTML = `
          <p style="font-size:1.04rem;line-height:1.75;color:var(--ink-secondary);max-width:66ch;margin-bottom:24px;">${escapeHtml(band.lead)}</p>
          <div class="ebook-callout">
            <div class="ebook-callout-copy">
              <h3>${escapeHtml(band.ebookTitle)}</h3>
                <p>${band.ebookChapters.length?'Đọc nhanh '+band.ebookChapters.length+' chương tổng quan phong cách sáng tác Hồ Chí Minh trước khi đi sâu vào từng tác phẩm.':'Chưa có chương sách được đăng.'}</p>
            </div>
            ${band.ebookChapters.length?`<button type="button" class="btn btn-bronze" id="open-ebook-btn">${icon('book', 16)}<span>Mở Ebook Ngữ văn 12</span></button>`:''}
          </div>
          ${summaryTableHTML}
        `;
      } else if (band.type === 'study-quotes') {
        const sourcesTableHTML = band.sourcesTable
          ? renderEditorialTableHTML(band.sourcesTable, (row, cols) => `
              <tr>
                <td data-label="${escapeHtml(cols[0])}"><strong>${escapeHtml(row.name)}</strong></td>
                <td data-label="${escapeHtml(cols[1])}">${escapeHtml(row.type)}</td>
                <td data-label="${escapeHtml(cols[2])}">${escapeHtml(row.focus)}</td>
              </tr>
            `)
          : '';

        let quotesBlockHTML = '';
        if (band.quoteGroups && band.quoteGroups.length) {
          const totalQuotes = band.quoteGroups.reduce((sum, g) => sum + ((g.quotes || []).length), 0);
          quotesBlockHTML = `
            <div class="quote-toolbar" data-quote-toolbar="${escapeHtml(band.id)}">
              <div class="quote-filter-tabs" role="group" aria-label="Lọc lời dạy của Bác theo chủ đề">
                <button type="button" class="quote-filter-tab active" data-quote-filter="all" aria-pressed="true">Tất cả (${totalQuotes})</button>
                ${band.quoteGroups.map((g) => `
                  <button type="button" class="quote-filter-tab" data-quote-filter="${escapeHtml(g.id)}" aria-pressed="false">${escapeHtml(g.label)}</button>
                `).join('')}
              </div>
              <button type="button" class="btn-auto-read-quotes" data-auto-read-band="${escapeHtml(band.id)}" aria-pressed="false">
                ${icon('volume', 15)}<span>Đọc tự động các lời dạy</span>
              </button>
            </div>
            <div class="quote-groups-wrap" data-quote-groups-for="${escapeHtml(band.id)}">
              ${band.quoteGroups.map((g) => `
                <div class="quote-group-block" data-quote-group="${escapeHtml(g.id)}">
                  <h3 class="quote-group-heading">${escapeHtml(g.label)}</h3>
                  <div class="quote-list">
                    ${(g.quotes || []).map((q) => `
                      <div class="quote-item" data-audio="${escapeHtml(q.audioSrc)}">
                        <blockquote>${escapeHtml(q.text)}</blockquote>
                        <cite>— ${escapeHtml(q.source)}</cite>
                      </div>
                    `).join('')}
                  </div>
                </div>
              `).join('')}
            </div>
          `;
        } else {
          quotesBlockHTML = `
            <div class="quote-list" style="margin-bottom:32px;max-width:72ch;">
              ${(band.quotes || []).map((q) => `
                <div class="quote-item" data-audio="${escapeHtml(q.audioSrc)}">
                  <blockquote>${escapeHtml(q.text)}</blockquote>
                  <cite>— ${escapeHtml(q.source)}</cite>
                </div>
              `).join('')}
            </div>
          `;
        }

        const booksHTML = `
            <div class="books-showcase-section">
              <div class="books-showcase-header">
                <h3>Tủ sách &amp; Chuyên đề về Bác</h3>
                <p>Nhấn vào từng cuốn sách để xem giới thiệu chi tiết, điểm nổi bật, trích đoạn và nghe đọc.</p>
              </div>
              <div data-shelf="${escapeHtml(band.title)}" class="books-showcase-grid">
                ${(band.books || []).map((b, bIdx) => `
                  <button type="button" class="book-showcase-card" data-book-band="${escapeHtml(band.id)}" data-book-idx="${bIdx}" aria-label="Xem giới thiệu ${escapeHtml(b.title)}">
                    <div class="book-cover-stage">
                      <img src="${escapeHtml(b.imgSrc || Cham.blank)}" alt="Bìa sách ${escapeHtml(b.title)}" loading="lazy" />
                    </div>
                    <div class="book-card-body">
                      <span class="card-tag">${escapeHtml(b.tag)}</span>
                      <h4>${escapeHtml(b.title)}</h4>
                      <p>${escapeHtml(b.desc)}</p>
                      ${b.sourceCredit ? `<span class="book-source-credit">${escapeHtml(b.sourceCredit)}</span>` : ''}
                      <span class="link-editorial book-card-cta">Xem giới thiệu sách</span>
                    </div>
                  </button>
                `).join('')}
              </div>
            </div>
          `;

        bodyHTML = `
          ${quotesBlockHTML}
          ${booksHTML}
          ${sourcesTableHTML}
        `;
      } else if (band.type === 'literature-card') {
        const w = band.work;
        const figHTML = w.imgSrc
          ? `
            <figure style="margin:0;border:1px solid var(--line-strong);border-radius:var(--radius-sm);overflow:hidden;background:var(--paper-alt);">
              <img src="${escapeHtml(w.imgSrc)}" alt="${escapeHtml(w.imgCaption || band.title)}" style="width:100%;aspect-ratio:16/10;object-fit:cover;display:block;" loading="lazy" />
              <figcaption style="padding:9px 14px;font-size:0.8rem;color:var(--ink-muted);border-top:1px solid var(--line-subtle);">${escapeHtml(w.imgCaption || band.title)}</figcaption>
            </figure>
          `
          : '';
        const textHTML = `
          <div style="min-width:0;">
            <p style="font-size:0.84rem;color:var(--bronze-dark);margin-bottom:10px;">${escapeHtml(w.genre)}</p>
            <p style="font-size:1.02rem;line-height:1.72;margin-bottom:18px;color:var(--ink-secondary);max-width:64ch;">${escapeHtml(w.summary)}</p>
            <div class="editorial-notes-list" style="margin-bottom:20px;">
              ${(w.highlights || []).map((h) => `<div class="editorial-note"><p>${escapeHtml(h)}</p></div>`).join('')}
            </div>
            <blockquote style="font-family:var(--font-display);font-style:italic;font-size:1.18rem;line-height:1.62;color:var(--ink-primary);padding-left:16px;border-left:2px solid var(--vermilion);">${escapeHtml(w.quote)}</blockquote>${recordingPlayer(w)}
          </div>
        `;
        bodyHTML = w.imgSrc
          ? `<div class="editorial-split">${textHTML}${figHTML}</div>`
          : `<div class="editorial-split">${textHTML}${Reading.placeholder()}</div>`;
      } else if (band.type === 'poem-study') {
        const p = band.poem;
        const groupKey = `poem-${band.id}`;
        lightboxGroups[groupKey] = [
          {
            tag: 'Minh họa màu nước trên giấy dó',
            title: p.title,
            desc: p.aiArtLabel || '',
            imgSrc: p.imgSrc || ''
          }
        ];

        bodyHTML = `
          <div class="poem-spread">
            <div class="poem-box" data-audio="${escapeHtml(p.audioSrc)}">
              <h3>${escapeHtml(p.title)}</h3>
              ${p.phienAm ? `
                <div class="han-nom-grid">
                  <div>
                    <div style="font-size:0.8rem;font-weight:600;color:var(--ink-muted);margin-bottom:6px;">Phiên âm</div>
                    <div class="poem-stanza">${escapeHtml(p.phienAm)}</div>
                  </div>
                  <div>
                    <div style="font-size:0.8rem;font-weight:600;color:var(--ink-muted);margin-bottom:6px;">Dịch thơ</div>
                    <div class="poem-stanza">${escapeHtml(p.text)}</div>
                  </div>
                </div>
              ` : `<div class="poem-stanza" style="margin:14px 0 18px;">${escapeHtml(p.text)}</div>`}
              <p style="font-size:0.94rem;color:var(--ink-secondary);line-height:1.7;">${escapeHtml(p.analysis)}</p>
            </div>
            ${p.imgSrc ? `
              <div class="art-plate" role="button" tabindex="0" data-lightbox-group="${escapeHtml(groupKey)}" data-lightbox-idx="0" aria-label="Phóng to ${escapeHtml(p.title)}">
                <div class="art-thumb">
                  <img class="art-photo" src="${escapeHtml(p.imgSrc)}" alt="${escapeHtml(p.aiArtLabel || p.title)}" loading="lazy" />
                </div>
                <div class="art-body">
                  <h4>${escapeHtml(p.aiArtLabel || p.title)}</h4>
                  <p class="art-caption">Minh họa AI — nhấn để phóng to trên nền giấy dó.</p>
                </div>
              </div>
            ` : Reading.placeholder()}
          </div>
        `;
      } else if (band.type === 'gallery') {
        const items = band.items || [];
        const groupKey = `gal-${band.id}`;
        lightboxGroups[groupKey] = items;

        const journeyHTML = band.journeyInfographic
          ? `
            <div class="journey-infographic">
              <div class="journey-infographic-head">
                <h3>${escapeHtml(band.journeyInfographic.title)}</h3>
                <p>${escapeHtml(band.journeyInfographic.subtitle || '')}</p>
              </div>
              <div class="journey-grid">
                ${(band.journeyInfographic.milestones || []).map((m) => `
                  <article class="journey-step">
                    <div class="journey-year">${escapeHtml(m.year)}</div>
                    <div class="journey-place">${escapeHtml(m.place)}</div>
                    <h4>${escapeHtml(m.title)}</h4>
                    <p>${escapeHtml(m.desc)}</p>
                    ${m.significance ? `<p style="margin-top:8px;font-size:0.84rem;color:var(--bronze-dark);"><strong>Ý nghĩa:</strong> ${escapeHtml(m.significance)}</p>` : ''}
                  </article>
                `).join('')}
              </div>
            </div>
          `
          : '';

        const urbanHTML = band.urbanPoster
          ? `
            <div class="urban-poster">
              <div class="urban-poster-head">
                <h3>${escapeHtml(band.urbanPoster.title)}</h3>
                <p>${escapeHtml(band.urbanPoster.subtitle || '')}</p>
              </div>
              <div class="urban-poster-grid">
                ${(band.urbanPoster.items || []).map((u) => `
                  <article class="urban-card">
                    <h4>${escapeHtml(u.title)}</h4>
                    <p class="urban-card-situation">${escapeHtml(u.situation)}</p>
                    <blockquote class="urban-card-quote">${escapeHtml(u.quote)}</blockquote>${recordingPlayer(u)}
                    <p class="urban-card-action"><strong>Hành động:</strong> ${escapeHtml(u.action)}</p>
                  </article>
                `).join('')}
              </div>
            </div>
          `
          : '';

        const citizenHTML = band.citizenInfographic
          ? `
            <div class="citizen-infographic">
              <div class="citizen-infographic-head">
                <h3>${escapeHtml(band.citizenInfographic.title)}</h3>
                <p>${escapeHtml(band.citizenInfographic.subtitle || '')}</p>
              </div>
              <div class="citizen-pillars">
                ${(band.citizenInfographic.pillars || []).map((pl) => `
                  <article class="citizen-pillar">
                    <h4>${escapeHtml(pl.title)}</h4>
                    <p>${escapeHtml(pl.rule)}</p>
                    <p style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line-subtle);font-size:0.82rem;color:var(--bronze-dark);"><strong>Thực hành:</strong> ${escapeHtml(pl.action)}</p>
                  </article>
                `).join('')}
              </div>
            </div>
          `
          : '';

        bodyHTML = `
          <div data-shelf="${escapeHtml(band.title)}" class="gallery-grid">
            ${items.map((item, idx) => `
              <div class="art-plate" role="button" tabindex="0" data-lightbox-group="${escapeHtml(groupKey)}" data-lightbox-idx="${idx}" aria-label="Xem ảnh ${escapeHtml(item.title)}">
                ${item.imgSrc ? `
                  <div class="art-thumb">
                    <img class="art-photo" src="${escapeHtml(item.imgSrc)}" alt="${escapeHtml(item.title)}" loading="lazy" />
                  </div>
                ` : Reading.placeholder()}
                <div class="art-body">
                  <span class="card-tag">${escapeHtml(item.tag)}</span>
                  <h4>${escapeHtml(item.title)}</h4>
                  <p>${escapeHtml(item.desc)}</p>
                </div>
              </div>
            `).join('')}
          </div>
          ${journeyHTML}
          ${urbanHTML}
          ${citizenHTML}
        `;
      } else if (band.type === '3d-viewer') {
        pending3D = { prefix: viewerPrefix, defaultModel: band.defaultModel };
        bodyHTML = render3DViewerHTML(viewerPrefix, band.models || ['nharong'], band.defaultModel);
      } else if (band.type === 'media') {
        const items = band.items || [];
        const categories = [...new Set(items.map((m) => m.category).filter(Boolean))];
        const showFilters = categories.length > 1 && items.length > 3;
        bodyHTML = `
          ${showFilters ? `
            <div class="media-filters" data-filter-band="${escapeHtml(band.id)}" role="group" aria-label="Lọc nội dung đa phương tiện">
              <button type="button" class="media-filter-btn active" data-filter-cat="all" aria-pressed="true">Tất cả</button>
              ${categories.map((cat) => `
                <button type="button" class="media-filter-btn" data-filter-cat="${escapeHtml(cat)}" aria-pressed="false">${escapeHtml(cat)}</button>
              `).join('')}
            </div>
          ` : ''}
          <div data-shelf="${escapeHtml(band.title)}" class="media-grid" data-media-grid="${escapeHtml(band.id)}">
            ${items.map((m, idx) => `
              <div class="media-card" data-media-cat="${escapeHtml(m.category || '')}">
                <div class="media-embed-placeholder">
                  <img class="media-cover-img" src="${escapeHtml(m.imgSrc || Cham.blank)}" alt="${escapeHtml(m.title)}" loading="lazy" />
                  <button type="button" class="play-circle" data-media-idx="${idx}" data-band-id="${escapeHtml(band.id)}" aria-label="Phát ${escapeHtml(m.title)}">${icon('play', 18)}</button>
                  <span style="position:absolute;left:0;right:0;bottom:0;padding:18px 12px 8px;background:linear-gradient(180deg,transparent,rgba(18,12,8,0.82));font-size:0.78rem;color:#F3EAD9;font-variant-numeric:tabular-nums;">${escapeHtml(m.sourceLabel)} • ${escapeHtml(m.duration)}</span>
                </div>
                <div class="media-body">
                  <span class="card-tag">${escapeHtml(m.kind)}</span>
                  <h4>${escapeHtml(m.title)}</h4>
                  <p>${escapeHtml(m.desc)}</p>
                  <button type="button" class="mini-action-btn" style="align-self:flex-start;padding-left:0;color:var(--ink-primary);border-bottom:1px solid var(--line-strong);" data-media-idx="${idx}" data-band-id="${escapeHtml(band.id)}">
                    ${icon('play', 13)}<span>Nghe / Xem nội dung</span>
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        `;
      } else if (band.type === 'creative') {
        bodyHTML = `
          <div data-shelf="${escapeHtml(band.title)}" class="editorial-columns-2">
            ${(band.items || []).map((c) => `
              <div class="poem-box" data-audio="${escapeHtml(c.audioSrc)}">
                <span class="card-tag">${escapeHtml(c.tag)}</span>
                <h4 style="font-family:var(--font-display);font-size:1.36rem;font-weight:500;color:var(--ink-primary);margin-bottom:10px;">${escapeHtml(c.title)}</h4>
                <div class="poem-stanza">${escapeHtml(c.body)}</div>
                ${Reading.link(sectionKey,band,c)}
              </div>
            `).join('')}
          </div>
        `;
      } else if (band.type === 'collection') {
        bodyHTML = `
          <div data-shelf="${escapeHtml(band.title)}" class="editorial-columns-3">
            ${(band.items || []).map((c) => `
              <div class="editorial-entry">
                <span class="card-tag">${escapeHtml(c.tag)}</span>
                <h3>${escapeHtml(c.title)}</h3>
                <p>${escapeHtml(c.desc)}</p>
                ${Reading.link(sectionKey,band,c)}
              </div>
            `).join('')}
          </div>
        `;
      }

      return `
        <section class="band-section ${altClass}" id="${escapeHtml(band.id)}">
          <div class="container">
            <div class="band-header">
              <div class="band-title-wrap">
                ${band.num ? `<span class="band-badge">${escapeHtml(band.num)}</span>` : ''}
                <div>
                  <h2 class="band-title" data-typewriter>${escapeHtml(band.title)}</h2>
                  <p class="band-subtitle">${escapeHtml(band.subtitle)}</p>
                </div>
              </div>
            </div>
            ${bodyHTML}
          </div>
        </section>
      `;
    }).join('');

    const bannerCrestHTML = data.bannerCrest
      ? `<div class="masthead-crest-badge"><img src="${escapeHtml(data.bannerCrest.logoSrc)}" alt="" width="28" height="27" /><span>${escapeHtml(data.bannerCrest.label)}</span></div>`
      : '';
    const bannerPoemHTML = data.bannerPoem && (data.bannerPoem.lines || []).length
      ? `
        <blockquote class="masthead-poem-quote">
          <div class="masthead-poem-lines">${data.bannerPoem.lines.map((ln) => `<span>${escapeHtml(ln)}</span>`).join('')}</div>
          ${data.bannerPoem.author ? `<cite>— ${escapeHtml(data.bannerPoem.author)}</cite>` : ''}
        </blockquote>
      `
      : '';

    appMain.innerHTML = `
      <section class="page-masthead masthead-panoramic">
        <div class="container">
          <div class="breadcrumb"><a href="#home">Trang chủ</a><span>/</span><span>${escapeHtml(data.title)}</span></div>
          ${data.heroBg ? `
            <figure class="masthead-banner-frame ${data.bannerPhoto ? 'is-campus-photo' : ''}">
              <img src="${escapeHtml(data.heroBg)}" alt="${escapeHtml(data.title)}" />
              ${bannerCrestHTML}
            </figure>
          ` : Reading.placeholder()}
          <div class="masthead-copy">
            <h1>${escapeHtml(data.title)}</h1>
            <p class="${data.bannerPoem ? 'masthead-sub-small' : ''}">${escapeHtml(data.subtitle)}</p>
            ${bannerPoemHTML}
          </div>
        </div>
      </section>

      <div class="band-nav-bar">
        <div class="container">
          <div class="band-nav-list">
            ${data.bands.map((b) => {
              const shortLabel = b.navLabel || b.title;
              return `<button type="button" class="band-chip" data-scroll-to="${escapeHtml(b.id)}" title="${escapeHtml(b.title)}" aria-label="${escapeHtml(b.title)}"><span>${escapeHtml(shortLabel)}</span></button>`;
            }).join('')}
          </div>
        </div>
      </div>

      ${bandsHTML}
    `;

    const scrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';

    // Wire band jumper chips & clickable editorial summaryTable rows
    appMain.querySelectorAll('[data-scroll-to]').forEach((el) => {
      const go = () => {
        const target = document.getElementById(el.getAttribute('data-scroll-to'));
        if (target) target.scrollIntoView({ behavior: scrollBehavior, block: 'start' });
      };
      el.addEventListener('click', go);
      if (el.tagName.toLowerCase() === 'tr') {
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            go();
          }
        });
      }
    });

    // Wire Ebook launcher button
    const ebookBtn = document.getElementById('open-ebook-btn');
    if (ebookBtn) ebookBtn.addEventListener('click', openEbookModal);

    // Wire intro feature photo lightbox
    appMain.querySelectorAll('[data-intro-photo-band]').forEach((fig) => {
      const bandId = fig.getAttribute('data-intro-photo-band');
      const band = data.bands.find((b) => b.id === bandId);
      if (!band || !band.content || !band.content.imgSrc) return;
      const openIntro = () => openPhotoLightbox([{
        tag: band.title,
        title: band.content.imgCaption || band.title,
        desc: band.subtitle || '',
        imgSrc: band.content.imgSrc
      }], 0);
      fig.addEventListener('click', openIntro);
      fig.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openIntro();
        }
      });
    });

    // Wire Grouped Quote Thematic Filters & Sequential Auto-Read
    appMain.querySelectorAll('[data-quote-toolbar]').forEach((bar) => {
      const bandId = bar.getAttribute('data-quote-toolbar');
      const wrap = appMain.querySelector(`[data-quote-groups-for="${bandId}"]`);
      if (!wrap) return;
      const filterBtns = bar.querySelectorAll('.quote-filter-tab');
      const blocks = wrap.querySelectorAll('.quote-group-block');
      const autoBtn = bar.querySelector('[data-auto-read-band]');

      filterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          stopSpeech();
          const picked = btn.getAttribute('data-quote-filter');
          filterBtns.forEach((b) => {
            const active = b === btn;
            b.classList.toggle('active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          blocks.forEach((block) => {
            const show = picked === 'all' || block.getAttribute('data-quote-group') === picked;
            block.hidden = !show;
          });
        });
      });

      if (autoBtn) {
        autoBtn.addEventListener('click', () => {
          if (autoReadState && autoReadState.btn === autoBtn) {
            stopSpeech();
            return;
          }
          const visibleQuotes = Array.from(wrap.querySelectorAll('.quote-group-block:not([hidden]) .quote-item'));
          startAutoReadQuotes(visibleQuotes, autoBtn);
        });
      }
    });

    // Wire Book Showcase Cards -> Detail Modal
    appMain.querySelectorAll('.book-showcase-card').forEach((card) => {
      card.addEventListener('click', () => {
        const bandId = card.getAttribute('data-book-band');
        const idx = Number(card.getAttribute('data-book-idx'));
        const band = data.bands.find((b) => b.id === bandId);
        const book = band && band.books && band.books[idx];
        if (book) openBookDetailModal(book);
      });
    });

    // Wire Art / Photo Lightbox cards
    appMain.querySelectorAll('[data-lightbox-group]').forEach((card) => {
      const groupKey = card.getAttribute('data-lightbox-group');
      const idx = Number(card.getAttribute('data-lightbox-idx'));
      const openCard = () => openPhotoLightbox(lightboxGroups[groupKey] || [], idx);
      card.addEventListener('click', openCard);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openCard();
        }
      });
    });

    // Wire Media Category Filters
    appMain.querySelectorAll('.media-filters').forEach((bar) => {
      const bandId = bar.getAttribute('data-filter-band');
      const grid = appMain.querySelector(`[data-media-grid="${bandId}"]`);
      if (!grid) return;
      const filterBtns = bar.querySelectorAll('.media-filter-btn');
      const cards = grid.querySelectorAll('.media-card');

      filterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const cat = btn.getAttribute('data-filter-cat');
          filterBtns.forEach((b) => {
            const active = b === btn;
            b.classList.toggle('active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          cards.forEach((card) => {
            const show = cat === 'all' || card.getAttribute('data-media-cat') === cat;
            card.hidden = !show;
          });
        });
      });
    });

    // Wire Media Player Modal (safe https:// iframe embed OR official channel fallback)
    appMain.querySelectorAll('[data-media-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bandId = btn.getAttribute('data-band-id');
        const idx = Number(btn.getAttribute('data-media-idx'));
        const band = data.bands.find((b) => b.id === bandId);
        const item = band && band.items && band.items[idx];
        if (!item) return;

        const links = window.CHAM_DATA.channels.filter(ch=>['youtube','spotify'].includes(ch.id)&&safeUrl(ch.url));
        stopSpeech();
        const playerHTML = (Reading.player(item.embedUrl,item.title) + recordingPlayer(item)) || `
          <div class="media-pending">
            <p>Chưa có đường dẫn phát riêng cho mục này.</p>
            ${links.map(ch=>`<a class="btn btn-outline-bronze" target="_blank" rel="noopener noreferrer" href="${escapeHtml(ch.url)}">${escapeHtml(ch.name)} · ${escapeHtml(ch.handle)}</a>`).join('')}
          </div>`;

        openModal(`
          <span class="card-tag">${escapeHtml(item.kind)} • ${escapeHtml(item.duration)}</span>
          <h2 style="font-family:var(--font-display);font-size:1.75rem;color:var(--crimson);margin-bottom:10px;padding-right:38px;line-height:1.2;">${escapeHtml(item.title)}</h2>
          <p style="margin-bottom:16px;color:var(--ink-secondary);line-height:1.68;">${escapeHtml(item.desc)}</p>
          ${playerHTML}
          <div class="quote-item">
            <strong style="font-size:0.86rem;color:var(--bronze-dark);">Lời dẫn / Tóm tắt nội dung:</strong>
            <p style="margin-top:6px;color:var(--ink-primary);">${escapeHtml(item.transcript)}</p>
          </div>
        `);
      });
    });

    if (pending3D) {
      wire3DViewer(pending3D.prefix, pending3D.defaultModel);
    }
  }

  /* ========================================================================
     7. MAP PAGE (Bản đồ Điểm chạm Thành phố Bác)
     ======================================================================== */
  function renderMapPage() {
    const map = window.CHAM_DATA.site.map;
    const mapIntro = window.CHAM_DATA && window.CHAM_DATA.mapIntro;

    appMain.innerHTML = `
      <section class="page-masthead masthead-panoramic">
        <div class="container">
          <div class="breadcrumb"><a href="#home">Trang chủ</a><span>/</span><span>3D Địa Danh HCM</span></div>
          <figure class="masthead-banner-frame">
            <img src="${escapeHtml(map.heroBg || Cham.blank)}" alt="Mô hình 3D – Dấu ấn di sản" />
          </figure>
          <div class="masthead-copy">
            <h1>${escapeHtml(map.title)}</h1>
            <p>${escapeHtml(map.subtitle)}</p>
          </div>
        </div>
      </section>

      ${mapIntro ? `
        <section class="band-section" id="map-intro">
          <div class="container">
            <div class="band-header">
              <div class="band-title-wrap">
                <span class="band-badge">${escapeHtml(mapIntro.badge)}</span>
                <div>
                  <h2 class="band-title">${escapeHtml(mapIntro.title)}</h2>
                  <p class="band-subtitle">${escapeHtml(mapIntro.subtitle)}</p>
                </div>
              </div>
            </div>
            <div class="editorial-split">
              <p style="font-size:1.04rem;line-height:1.75;color:var(--ink-secondary);max-width:58ch;">${escapeHtml(mapIntro.lead)}</p>
              <div class="editorial-notes-list">
                ${(mapIntro.points || []).map((pt) => `
                  <div class="editorial-note"><p>${escapeHtml(pt)}</p></div>
                `).join('')}
              </div>
            </div>
          </div>
        </section>
      ` : ''}

      <section class="band-section ${mapIntro ? 'band-alt' : ''}">
        <div class="container" id="hcmc-map-mount"></div>
      </section>

      <section class="band-section ${mapIntro ? '' : 'band-alt'}" id="map-3d-preview-wrap">
        <div class="container">
          <div class="band-header">
            <div class="band-title-wrap">
              <span class="band-badge">3D Địa danh</span>
              <div>
                <h2 class="band-title">${escapeHtml(map.modelTitle)}</h2>
                <p class="band-subtitle">${escapeHtml(map.modelLead)}</p>
              </div>
            </div>
          </div>
          ${render3DViewerHTML('map', map.models, map.defaultModel)}
        </div>
      </section>
    `;

    const mount=document.getElementById('hcmc-map-mount'), version=routeVersion;
    loadScript('js/vn-map-paths.js').then(()=>loadScript('js/map.js')).then(()=>{
      if(version===routeVersion&&mount.isConnected)window.CHAM_MAP.renderMapSection('hcmc-map-mount',previewSelection?.item);
    }).catch(()=>{if(mount.isConnected)mount.textContent='Chưa tải được bản đồ. Hãy tải lại trang.';});
    wire3DViewer('map', map.defaultModel);
  }

  /* ========================================================================
     8. CONNECT PAGE (5 Sections + 2-Layer Reflections + 2×2 Quiz + Archival Form)
     ======================================================================== */
  function renderConnectPage() {
    const storedReflections = window.CHAM_DATA.initialReflections || [];
    const connect=window.CHAM_DATA.site.connect;
    const scrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';

    appMain.innerHTML = `
      <section class="page-masthead masthead-panoramic">
        <div class="container">
          <div class="breadcrumb"><a href="#home">Trang chủ</a><span>/</span><span>Kết nối &amp; Gửi bài</span></div>
          <figure class="masthead-banner-frame">
            <img src="${escapeHtml(connect.heroBg||Cham.blank)}" alt="Kết nối sức mạnh tuổi trẻ" />
          </figure>
          <div class="masthead-copy">
            <h1>${escapeHtml(connect.title)}</h1>
            <p>${escapeHtml(connect.subtitle)}</p>
            <div class="masthead-quick-actions">
              <button type="button" class="btn btn-bronze" data-connect-jump="kn-gui-bai">Gửi bài</button>
              <button type="button" class="btn btn-outline-bronze" data-connect-jump="kn-cam-nhan">Đọc cảm nhận</button>
              <button type="button" class="btn btn-outline-bronze" data-connect-jump="kn-quiz">Trò chơi trí tuệ</button>
            </div>
          </div>
        </div>
      </section>

      <!-- Phần 1: Giới thiệu -->
      <section class="band-section" id="kn-gioi-thieu">
        <div class="container">
          <div class="band-header">
            <div class="band-title-wrap">
              <div>
                <h2 class="band-title"></h2>
                <p class="band-subtitle"></p>
              </div>
            </div>
          </div>
          <p style="font-size:1.02rem;line-height:1.75;color:var(--ink-secondary);max-width:66ch;margin-bottom:28px;">${escapeHtml(connect.intro)}</p>
          ${renderChannelsGridHTML()}
        </div>
      </section>

      <!-- Phần 2: Thư / Cảm nhận / Chia sẻ (2 lớp) -->
      <section class="band-section band-alt" id="kn-cam-nhan">
        <div class="container">
          <div class="band-header">
            <div class="band-title-wrap">
              <div>
                <h2 class="band-title"></h2>
                <p class="band-subtitle"></p>
              </div>
            </div>
          </div>
          <div class="editorial-columns-3" id="reflections-grid" data-shelf="Cảm nhận" style="margin-bottom:32px;">
            ${storedReflections.map((r) => `
              <div class="editorial-entry">
                ${r.pending ? '<span class="status-pill-pending">Chờ biên tập rà soát</span>' : ''}
                <p style="font-family:var(--font-display);font-style:italic;font-size:1.08rem;line-height:1.62;color:var(--ink-primary);margin-bottom:10px;">“${escapeHtml(r.text)}”</p>
                <div style="font-size:0.84rem;color:var(--ink-muted);"><strong style="color:var(--vermilion);font-weight:600;">${escapeHtml(r.author)}</strong> · ${escapeHtml(r.date)}</div>
              </div>
            `).join('')}
          </div>

          <form class="form-panel reflection-composer" id="reflection-form" novalidate>
            <div class="reflection-composer-head">
              <h3>Gửi một dòng cảm nhận</h3>
              <p>Chia sẻ ngắn gọn, chân thành — mỗi dòng cảm nhận sẽ được Ban biên tập CHẠM rà soát trước khi hiển thị công khai.</p>
            </div>
            <div class="form-row-2">
              <div class="form-group">
                <label for="ref-name">Họ tên hoặc bút danh của bạn</label>
                <input class="form-control" id="ref-name" placeholder="Ví dụ: Minh Anh hoặc Bút danh của bạn" />
              </div>
              <div class="form-group">
                <label for="ref-school">Trường THPT / Lớp</label>
                <input class="form-control" id="ref-school" placeholder="Ví dụ: THPT Nguyễn Chí Thanh – 12A1" />
              </div>
            </div>
            <div class="form-group" style="margin-top:14px;">
              <div class="form-label-row">
                <label for="ref-content">Dòng cảm nhận của bạn</label>
                <span class="char-counter" id="ref-char-count">0 / 500</span>
              </div>
              <textarea class="form-control" id="ref-content" rows="3" maxlength="500" placeholder="Chia sẻ suy nghĩ của bạn (khuyến khích tối đa 500 chữ)..."></textarea>
              <span class="form-helper-note">Nội dung sẽ được Ban biên tập CHẠM rà soát trước khi hiển thị công khai.</span>
            </div>
            <input type="text" id="ref-hp" class="hp-field" tabindex="-1" autocomplete="off" aria-hidden="true" />
            <div class="reflection-composer-actions">
              <button type="submit" class="btn btn-bronze">Gửi lời nhắn</button>
              <div id="ref-feedback" role="status" aria-live="polite" class="form-feedback-msg"></div>
            </div>
          </form>
        </div>
      </section>

      <!-- Phần 3: Trò chơi trí tuệ -->
      <section class="band-section" id="kn-quiz">
        <div class="container">
          <div class="band-header">
            <div class="band-title-wrap">
              <div>
                <h2 class="band-title"></h2>
                <p class="band-subtitle"></p>
              </div>
            </div>
          </div>
          <div class="quiz-box" id="quiz-mount"></div>
        </div>
      </section>

      <!-- Phần 4: Gửi bài -->
      <section class="band-section band-alt" id="kn-gui-bai">
        <div class="container">
          <div class="band-header">
            <div class="band-title-wrap">
              <div>
                <h2 class="band-title"></h2>
                <p class="band-subtitle"></p>
              </div>
            </div>
          </div>

          <div class="editorial-split">
            <form class="form-panel form-grid" id="submit-work-form" novalidate>
              <div class="form-row-2">
                <div class="form-group">
                  <label for="sub-name">Họ tên / Bút danh <span class="req-mark">*</span></label>
                  <input class="form-control" id="sub-name" required placeholder="VD: Nguyễn Minh Khang" />
                </div>
                <div class="form-group">
                  <label for="sub-school">Trường THPT / Lớp <span class="req-mark">*</span></label>
                  <input class="form-control" id="sub-school" required placeholder="VD: THPT Nguyễn Chí Thanh – 12A2" />
                </div>
              </div>
              <div class="form-row-2">
                <div class="form-group">
                  <label for="sub-email">Email liên hệ (không công khai) <span class="req-mark">*</span></label>
                  <input class="form-control" id="sub-email" type="email" required placeholder="email@truong.edu.vn" />
                </div>
                <div class="form-group">
                  <label for="sub-section">Phân khu dự kiến</label>
                  <select class="form-control" id="sub-section">
                    <option value="Lời Bác sáng đời ta">Lời Bác sáng đời ta</option>
                    <option value="Học thơ văn Bác Hồ">Học thơ văn Bác Hồ</option>
                    <option value="Tự hào Thành phố mang tên Bác">Tự hào Thành phố mang tên Bác</option>
                    <option value="Không gian văn hóa trường em">Không gian văn hóa trường em</option>
                    <option value="3D Địa danh HCM">3D Địa danh HCM</option>
                    <option value="Hậu trường">Hậu trường</option>
                  </select>
                </div>
              </div>
              <div class="form-row-2">
                <div class="form-group">
                  <label for="sub-type">Thể loại đóng góp</label>
                  <select class="form-control" id="sub-type">
                    <option value="Thơ / văn nghị luận">Thơ / văn nghị luận</option>
                    <option value="Dân ca / nhạc / podcast">Dân ca / nhạc / podcast</option>
                    <option value="Tranh vẽ / poster / đồ họa AI">Tranh vẽ / poster / đồ họa AI</option>
                    <option value="Mô hình 3D / video">Mô hình 3D / video</option>
                    <option value="Thư – cảm nhận">Thư – cảm nhận</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="sub-title">Tiêu đề tác phẩm <span class="req-mark">*</span></label>
                  <input class="form-control" id="sub-title" required placeholder="Nhập tiêu đề bài viết hoặc tác phẩm..." />
                </div>
              </div>
              <div class="form-group">
                <label for="sub-content">Nội dung hoặc liên kết Google Drive / YouTube <span class="req-mark">*</span></label>
                <textarea class="form-control" id="sub-content" rows="4" required placeholder="Viết nội dung tác phẩm hoặc dán link chia sẻ..."></textarea>
              </div>
              <div class="form-group">
                <label for="sub-source">Nguồn trích dẫn / Ghi chú AI <span id="sub-source-req" class="form-opt-label">(Khuyến khích; bắt buộc với tranh AI &amp; tư liệu sưu tầm)</span></label>
                <input class="form-control" id="sub-source" placeholder="Ghi rõ nguồn tư liệu, sách tham khảo hoặc công cụ AI đã sử dụng..." />
              </div>
              <div class="form-group">
                <label for="sub-file">Tệp đính kèm <span class="form-opt-label">(Tùy chọn • JPG, PNG, PDF, MP3, MP4 tối đa ${window.CHAM_UPLOAD_MB||20} MB)</span></label>
                <input class="form-control form-file-input" id="sub-file" type="file" accept=".jpg,.jpeg,.png,.pdf,.mp3,.mp4" />
                <span class="form-helper-note">Tệp được gửi riêng tới Ban biên tập và chỉ xuất hiện công khai sau khi được duyệt.</span>
              </div>
              <label class="form-check-row" for="sub-consent">
                <input type="checkbox" id="sub-consent" required />
                <span>Tôi xác nhận tác phẩm là sản phẩm tự thực hiện hoặc đã ghi rõ nguồn trích dẫn, đồng thời tuân thủ quy tắc cộng đồng CHẠM.</span>
              </label>
              <input type="text" id="sub-hp" class="hp-field" tabindex="-1" autocomplete="off" aria-hidden="true" />
              <button type="submit" class="btn btn-bronze">Gửi tác phẩm về Ban biên tập CHẠM</button>
              <p class="form-helper-note" style="margin:0;">Bài gửi được lưu tại máy chủ. Email liên hệ và tệp gốc chỉ dành cho Ban biên tập.</p>
              <div id="sub-feedback" role="status" aria-live="polite" class="form-feedback-msg"></div>
            </form>

            <div>
              <h3 style="font-family:var(--font-display);font-size:1.38rem;font-weight:500;color:var(--ink-primary);margin-bottom:14px;">Tác phẩm vừa tiếp nhận</h3>
              <div id="submitted-list">
                <p id="submitted-empty" style="color:var(--ink-muted);font-size:0.92rem;border-top:1px solid var(--line-strong);padding-top:14px;">Chưa có bài mới trong phiên này — những trang viết đầu tiên đang chờ được mở ra.</p>
              </div>
            </div>
          </div>

          <div class="connect-cross-links">
            <span>Tiếp nối hành trình:</span>
            <button type="button" class="link-editorial" data-connect-jump="kn-quiz">Thử sức Trò chơi trí tuệ</button>
            <button type="button" class="link-editorial" data-connect-jump="kn-hau-truong">Xem Hậu trường thực hiện dự án</button>
          </div>
        </div>
      </section>

      <!-- Phần 5: Hậu trường -->
      <section class="band-section" id="kn-hau-truong">
        <div class="container">
          <div class="band-header">
            <div class="band-title-wrap">
              <div>
                <h2 class="band-title"></h2>
                <p class="band-subtitle"></p>
              </div>
            </div>
          </div>
          <div class="editorial-columns-3" data-shelf="Hậu trường"></div>
        </div>
      </section>
    `;

    // Wire smooth jump buttons inside Connect page
    appMain.querySelectorAll('[data-connect-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.getAttribute('data-connect-jump'));
        if (target) target.scrollIntoView({ behavior: scrollBehavior, block: 'start' });
      });
    });

    for(const section of connect.sections) {
      const el=document.getElementById(section.id);
      if(!el)continue;
      if(section.hidden){el.remove();continue;}
      el.querySelector('.band-title').textContent=section.title;
      el.querySelector('.band-subtitle').textContent=section.id==='kn-quiz' && section.subtitle===window.CHAM_SITE.connect.sections[2].subtitle
        ? section.subtitle.replace('5 câu hỏi',Math.min(5,window.CHAM_DATA.quizQuestions.length)+' câu hỏi').replace('15 câu',window.CHAM_DATA.quizQuestions.length+' câu')
        : section.subtitle;
    }
    const behind=document.querySelector('#kn-hau-truong .editorial-columns-3');
    if(behind)behind.innerHTML=connect.behind.map(row=>'<div class="editorial-entry"><h3>'+escapeHtml(row.title)+'</h3><p>'+escapeHtml(row.desc)+'</p></div>').join('');
    appMain.querySelectorAll('[data-connect-jump]').forEach(btn=>{if(!document.getElementById(btn.dataset.connectJump))btn.hidden=true;});
    mountQuiz();
    window.wireSubmissions(isPreview);
  }

  function mountQuiz() {
    const mount = document.getElementById('quiz-mount');
    if (!mount) return;
    const pool = (window.CHAM_DATA && window.CHAM_DATA.quizQuestions) || [];
    if (!pool.length) {mount.innerHTML='<p>Chưa có câu hỏi được đăng.</p>';return;}

    function pickRound(src, count) {
      const copy = [...src];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy.slice(0, Math.min(count, copy.length));
    }

    const selectedQuestion=previewSelection?.path?.startsWith('quizQuestions.') && pool[previewSelection.index];
    let qs = selectedQuestion ? [selectedQuestion,...pool.filter(q=>q!==selectedQuestion).slice(0,4)] : pickRound(pool, 5);
    let idx = 0;
    let score = 0;
    let selected = -1;
    let answered = false;
    let hintOpen = false;

    function renderSegments(doneCount) {
      return `
        <div class="quiz-segments" role="progressbar" aria-label="Tiến độ trả lời câu hỏi" aria-valuemin="0" aria-valuemax="${qs.length}" aria-valuenow="${doneCount}">
          ${qs.map((_, sIdx) => `<span class="${sIdx < doneCount ? 'is-done' : (sIdx === doneCount ? 'is-current' : '')}"></span>`).join('')}
        </div>
      `;
    }

    function getTierMessage(s, total) {
      const ratio = s / Math.max(1, total);
      if (ratio === 1) return { title: 'Xuất sắc – Bạn rất am hiểu di sản!', desc: 'Mỗi câu trả lời chính xác là một lần bạn chạm thật sâu vào lịch sử, văn chương và Thành phố mang tên Bác.' };
      if (ratio >= 0.8) return { title: 'Rất đáng tự hào!', desc: 'Nền tảng hiểu biết của bạn rất vững chắc — thử thêm một bộ câu hỏi mới để khám phá trọn ngân hàng '+pool.length+' câu.' };
      if (ratio >= 0.6) return { title: 'Hành trình đang mở ra đầy hứa hẹn', desc: 'Bạn đã nắm được nhiều mốc chính; ghé lại Lời Bác sáng đời ta và 3D Địa Danh HCM để khám phá thêm chi tiết thú vị.' };
      return { title: 'Một lời mời gọi khám phá', desc: 'Hãy dạo một vòng qua các chuyên mục của CHẠM rồi quay lại thử sức với bộ câu hỏi mới nhé!' };
    }

    function renderQ() {
      if (idx >= qs.length) {
        const tier = getTierMessage(score, qs.length);
        mount.innerHTML = `
          ${renderSegments(qs.length)}
          <div style="text-align:center;padding:18px 0;">
            <span class="card-tag">Kết quả thử thách</span>
            <h3 style="font-family:var(--font-display);font-size:1.72rem;color:var(--crimson);margin:8px 0;">${escapeHtml(tier.title)}</h3>
            <p style="font-size:1.1rem;font-weight:600;color:var(--ink-primary);margin-bottom:8px;font-variant-numeric:tabular-nums;">${score} / ${qs.length} câu trả lời đúng</p>
            <p style="font-size:0.98rem;max-width:52ch;margin:0 auto 22px;color:var(--ink-secondary);line-height:1.65;">${escapeHtml(tier.desc)}</p>
            <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-bronze" id="quiz-restart">${icon('reset', 15)}<span>Chơi lại bộ câu hỏi mới</span></button>
              <button type="button" class="btn btn-outline-bronze" id="quiz-to-connect">Gửi cảm nhận / Góp bài</button>
            </div>
          </div>
        `;
        const restartBtn = document.getElementById('quiz-restart');
        if (restartBtn) {
          restartBtn.addEventListener('click', () => {
            qs = pickRound(pool, 5);
            idx = 0;
            score = 0;
            selected = -1;
            answered = false;
            hintOpen = false;
            renderQ();
          });
        }
        const toConnectBtn = document.getElementById('quiz-to-connect');
        if (toConnectBtn) {
          toConnectBtn.hidden=!document.getElementById('kn-cam-nhan')&&!document.getElementById('kn-gui-bai');
          toConnectBtn.addEventListener('click', () => {
            const target = document.getElementById('kn-cam-nhan') || document.getElementById('kn-gui-bai');
            if (target) target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
          });
        }
        return;
      }

      const q = qs[idx];
      mount.innerHTML = `
        ${renderSegments(answered ? idx + 1 : idx)}
        <div class="quiz-meta-row">
          <span class="card-tag" style="margin:0;">Câu ${idx + 1} / ${qs.length}${q.topic ? ` • ${escapeHtml(q.topic)}` : ''}</span>
          <span id="quiz-score-label" class="quiz-score-label">Điểm: ${score}</span>
        </div>
        <div class="quiz-head-layout">
          <h3 class="quiz-question-title">${escapeHtml(q.q)}</h3>
          ${q.imgSrc ? `
            <div class="quiz-thumb-frame">
              <img src="${escapeHtml(q.imgSrc)}" alt="Hình minh họa câu hỏi" loading="lazy" />
            </div>
          ` : ''}
        </div>
        <div class="quiz-options">
          ${q.options.map((opt, i) => `
            <button type="button" class="quiz-opt-btn" data-opt="${i}" aria-pressed="false">
              <span class="quiz-opt-badge">${String.fromCharCode(65 + i)}</span>
              <span>${escapeHtml(opt)}</span>
            </button>
          `).join('')}
        </div>
        <div id="quiz-hint-box" class="quiz-hint-box" hidden>
          <p style="margin:0 0 6px;">${escapeHtml(q.hint || '')}</p>
          ${q.hintHash ? `<a href="${escapeHtml(q.hintHash)}" class="link-editorial">${escapeHtml(q.hintLabel || 'Xem tư liệu liên quan')}</a>` : ''}
        </div>
        <div id="quiz-explain" role="status" aria-live="polite" class="quiz-explain-box" hidden></div>
        <div class="quiz-controls-row">
          <button type="button" class="btn btn-outline-bronze" id="quiz-hint-btn" aria-expanded="false">Gợi ý (Xem tư liệu)</button>
          <button type="button" class="btn btn-bronze" id="quiz-submit-btn" disabled>Nộp câu trả lời</button>
          <button type="button" class="btn btn-bronze" id="quiz-next" hidden><span>${idx === qs.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo'}</span>${icon('chevronRight', 15)}</button>
        </div>
      `;

      const optBtns = mount.querySelectorAll('.quiz-opt-btn');
      const hintBtn = document.getElementById('quiz-hint-btn');
      const hintBox = document.getElementById('quiz-hint-box');
      const submitBtn = document.getElementById('quiz-submit-btn');
      const explainEl = document.getElementById('quiz-explain');
      const nextBtn = document.getElementById('quiz-next');

      optBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (answered) return;
          selected = Number(btn.getAttribute('data-opt'));
          optBtns.forEach((b, i) => {
            const isPicked = i === selected;
            b.classList.toggle('is-selected', isPicked);
            b.setAttribute('aria-pressed', isPicked ? 'true' : 'false');
          });
          if (submitBtn) submitBtn.disabled = false;
        });
      });

      if (hintBtn && hintBox) {
        hintBtn.addEventListener('click', () => {
          hintOpen = !hintOpen;
          hintBox.hidden = !hintOpen;
          hintBtn.setAttribute('aria-expanded', hintOpen ? 'true' : 'false');
          hintBtn.textContent = hintOpen ? 'Ẩn gợi ý' : 'Gợi ý (Xem tư liệu)';
        });
      }

      if (submitBtn) {
        submitBtn.addEventListener('click', () => {
          if (answered || selected < 0) return;
          answered = true;
          if (selected === q.answer) {
            score++;
            optBtns[selected].classList.add('correct');
          } else {
            optBtns[selected].classList.add('wrong');
            if (optBtns[q.answer]) optBtns[q.answer].classList.add('correct');
          }
          optBtns.forEach((b) => { b.disabled = true; });
          const scoreEl = document.getElementById('quiz-score-label');
          if (scoreEl) scoreEl.textContent = `Điểm: ${score}`;
          const segs = mount.querySelectorAll('.quiz-segments > span');
          if (segs[idx]) segs[idx].className = 'is-done';
          if (explainEl) {
            explainEl.hidden = false;
            explainEl.innerHTML = `<strong style="color:var(--ink-primary);">Bối cảnh tư liệu:</strong> ${escapeHtml(q.explain)}`;
          }
          submitBtn.hidden = true;
          if (hintBtn) hintBtn.hidden = true;
          if (nextBtn) {
            nextBtn.hidden = false;
            nextBtn.focus({ preventScroll: true });
          }
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          idx++;
          selected = -1;
          answered = false;
          hintOpen = false;
          renderQ();
        });
      }
    }

    renderQ();
  }

  /* ========================================================================
     9. MOBILE DRAWER, READER POPOVER & HEADER CONTROLS
     ======================================================================== */
  function isDrawerOpen() {
    return Boolean(mobileDrawer && mobileDrawer.classList.contains('open'));
  }

  function openMobileDrawer() {
    if (!mobileDrawer || !mobileDrawerBackdrop) return;
    closeReaderPopover();
    lastFocusedEl = document.activeElement;
    mobileDrawer.classList.add('open');
    mobileDrawerBackdrop.classList.add('open');
    mobileDrawer.setAttribute('aria-hidden', 'false');
    mobileDrawerBackdrop.setAttribute('aria-hidden', 'false');
    if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    if (mobileDrawerClose && typeof mobileDrawerClose.focus === 'function') {
      mobileDrawerClose.focus({ preventScroll: true });
    }
  }

  function closeMobileDrawer(restoreFocus) {
    if (!isDrawerOpen()) return;
    mobileDrawer.classList.remove('open');
    if (mobileDrawerBackdrop) mobileDrawerBackdrop.classList.remove('open');
    mobileDrawer.setAttribute('aria-hidden', 'true');
    if (mobileDrawerBackdrop) mobileDrawerBackdrop.setAttribute('aria-hidden', 'true');
    if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', 'false');
    if (!modalBackdrop || !modalBackdrop.classList.contains('open')) {
      document.body.style.overflow = '';
    }
    if (restoreFocus && mobileMenuBtn && typeof mobileMenuBtn.focus === 'function') {
      mobileMenuBtn.focus({ preventScroll: true });
    }
  }

  function isReaderPopoverOpen() {
    return Boolean(readerPopover && readerPopover.classList.contains('open'));
  }

  function toggleReaderPopover() {
    if (!readerPopover || !readerToggleBtn) return;
    const next = !isReaderPopoverOpen();
    readerPopover.classList.toggle('open', next);
    readerPopover.setAttribute('aria-hidden', next ? 'false' : 'true');
    readerToggleBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
  }

  function closeReaderPopover() {
    if (!isReaderPopoverOpen()) return;
    readerPopover.classList.remove('open');
    readerPopover.setAttribute('aria-hidden', 'true');
    if (readerToggleBtn) readerToggleBtn.setAttribute('aria-expanded', 'false');
  }

  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
      if (isDrawerOpen()) closeMobileDrawer(true);
      else openMobileDrawer();
    });
  }
  if (mobileDrawerClose) mobileDrawerClose.addEventListener('click', () => closeMobileDrawer(true));
  if (mobileDrawerBackdrop) mobileDrawerBackdrop.addEventListener('click', () => closeMobileDrawer(false));
  mobileNavLinks.forEach((link) => {
    link.addEventListener('click', () => closeMobileDrawer(false));
  });

  if (readerToggleBtn) {
    readerToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleReaderPopover();
    });
  }
  document.addEventListener('click', (e) => {
    if (isReaderPopoverOpen() && readerPopover && readerToggleBtn) {
      if (!readerPopover.contains(e.target) && !readerToggleBtn.contains(e.target)) {
        closeReaderPopover();
      }
    }
  });

  // Font Scale Controls (Desktop + Mobile)
  const fontScaleLabel = document.getElementById('font-scale-label');
  let fontScale = parseFloat(storageGetRaw('cham_font_scale', '1'));
  if (Number.isNaN(fontScale) || fontScale < 0.88 || fontScale > 1.2) fontScale = 1;

  function syncFontScaleUI() {
    document.documentElement.style.setProperty('--font-scale', String(fontScale));
    if (fontScaleLabel) fontScaleLabel.textContent = `${Math.round(fontScale * 100)}%`;
  }
  syncFontScaleUI();

  function applyFontScale(next) {
    fontScale = Math.round(Math.min(1.2, Math.max(0.88, next)) * 100) / 100;
    storageSet('cham_font_scale', String(fontScale));
    syncFontScaleUI();
    showToast(`Cỡ chữ: ${Math.round(fontScale * 100)}%`);
  }

  ['font-dec-btn', 'mobile-font-dec-btn'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => applyFontScale(fontScale - 0.06));
  });
  ['font-inc-btn', 'mobile-font-inc-btn'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => applyFontScale(fontScale + 0.06));
  });

  // Night Mode Controls (Desktop + Mobile)
  function syncThemeUI(isNight) {
    let metaTheme = document.querySelector('meta[name="theme-color"]');
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.setAttribute('name', 'theme-color');
      document.head.appendChild(metaTheme);
    }
    metaTheme.setAttribute('content', isNight ? '#15110E' : '#F6F0E4');

    const label = isNight ? 'Chế độ nền giấy dó' : 'Chế độ đọc đêm';
    ['theme-toggle-btn', 'mobile-theme-toggle-btn'].forEach((id) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.setAttribute('aria-pressed', isNight ? 'true' : 'false');
      btn.setAttribute('aria-label', label);
      const textSpan = btn.querySelector('span:not(.reader-menu-item-icon)');
      if (textSpan) textSpan.textContent = label;
    });
  }

  if (storageGetRaw('cham_night_mode', '0') === '1') {
    document.body.classList.add('night-mode');
  }
  syncThemeUI(document.body.classList.contains('night-mode'));

  function toggleNightMode() {
    const isNight = document.body.classList.toggle('night-mode');
    storageSet('cham_night_mode', isNight ? '1' : '0');
    syncThemeUI(isNight);
    showToast(isNight ? 'Đã bật chế độ đọc đêm' : 'Đã về nền giấy dó');
  }
  ['theme-toggle-btn', 'mobile-theme-toggle-btn'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', toggleNightMode);
  });

  /* ========================================================================
     10. SPEECH, BOOKMARKS & INLINE ACTIONS
     ======================================================================== */
  function openBookDetailModal(book) {
    if (!book) return;
    stopLogoVoice();
    stopSpeech();
    const introHTML = (book.intro || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('');
    const highlightsHTML = (book.highlights || []).length
      ? `
        <div class="book-modal-highlights">
          <h3>Giá trị nổi bật</h3>
          <ul>
            ${book.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
          </ul>
        </div>
      `
      : '';
    const excerptHTML = book.excerpt
      ? `<blockquote class="book-modal-excerpt">${escapeHtml(book.excerpt)}</blockquote>`
      : '';
    const narrationText = `${book.title}. ${book.authorYear || ''}. ${(book.intro || []).join(' ')} ${book.excerpt || ''}`;

    openModal(`
      <div class="book-modal-layout">
        <div class="book-modal-cover-col">
          <div class="book-modal-cover">
            <img src="${escapeHtml(book.imgSrc || Cham.blank)}" alt="Bìa sách ${escapeHtml(book.title)}" />
          </div>
          ${book.sourceCredit ? `<p class="book-modal-credit">${escapeHtml(book.sourceCredit)}</p>` : ''}
        </div>
        <div class="book-modal-meta">
          <span class="card-tag">${escapeHtml(book.tag || 'Tủ sách CHẠM')}</span>
          <h2 class="book-modal-title">${escapeHtml(book.title)}</h2>
          ${book.authorYear ? `<p class="book-modal-author">${escapeHtml(book.authorYear)}</p>` : ''}
          <div class="book-modal-intro">${introHTML}</div>
          ${highlightsHTML}
          ${excerptHTML}
          <div class="book-modal-actions">
            ${safeUrl(book.url)?`<a class="btn btn-outline-bronze" href="${escapeHtml(book.url)}" target="_blank" rel="noopener noreferrer">Mở tài liệu</a>`:''}
            <button type="button" class="btn btn-bronze" id="book-modal-speak-btn" aria-pressed="false">${icon('volume', 15)}<span>Nghe đọc</span></button>
          </div>
        </div>
      </div>
    `);

    const speakBtn = document.getElementById('book-modal-speak-btn');
    if (speakBtn) {
      speakBtn.addEventListener('click', () => toggleSpeak(narrationText, speakBtn, book.audioSrc));
    }
  }

  function stopAutoReadQuotes() {
    if (!autoReadState) return;
    const prevBtn = autoReadState.btn;
    autoReadState = null;
    if (prevBtn) {
      prevBtn.classList.remove('active');
      prevBtn.setAttribute('aria-pressed', 'false');
      setButtonIconLabel(prevBtn, 'volume', 'Đọc tự động các lời dạy', 15);
    }
  }

  function clearSpeakingHighlight() {
    if (activeSpeakingItem) {
      activeSpeakingItem.classList.remove('is-speaking');
      activeSpeakingItem = null;
    }
  }

  let currentReading=null;
  function recordingPlayer(item) {
    return item.audioSrc ? `<audio class="recording-player" controls preload="none" aria-label="Nghe bản thu" src="${escapeHtml(item.audioSrc)}"></audio>` : '';
  }
  document.addEventListener('play',e=>{
    if(e.target instanceof HTMLAudioElement) {
      stopSpeech();
      document.querySelectorAll('audio').forEach(a=>{if(a!==e.target)a.pause();});
    }
  },true);
  function stopSpeech() {
    const old=currentReading;
    currentReading=null;
    if(old instanceof HTMLAudioElement)old.pause();
    document.querySelectorAll('audio').forEach(a=>a.pause());
    stopAutoReadQuotes();
    clearSpeakingHighlight();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (activeSpeakBtn) {
      activeSpeakBtn.classList.remove('active');
      activeSpeakBtn.setAttribute('aria-pressed', 'false');
      setButtonIconLabel(activeSpeakBtn, 'volume', 'Nghe đọc', 13);
      activeSpeakBtn = null;
    }
  }

  function readOut(text, src, onEnd) {
    if(src) {
      const audio=currentReading=new Audio(src);
      audio.onended=()=>{if(currentReading===audio)onEnd();};
      const fallback=()=>{
        if(currentReading!==audio)return;
        currentReading=null;
        showToast('Không mở được bản thu. Đang thử giọng đọc trên thiết bị.');
        readOut(text,'',onEnd);
      };
      audio.onerror=fallback;
      audio.play().catch(fallback);
      return;
    }
    if (!('speechSynthesis' in window)) {
      showToast('Trình duyệt chưa hỗ trợ đọc văn bản');
      return stopSpeech();
    }
    const utter=currentReading=new SpeechSynthesisUtterance(text);
    utter.lang='vi-VN';
    const voice=pickVietnameseVoice();
    if(voice)utter.voice=voice;
    utter.rate=0.95;
    utter.onend=()=>{if(currentReading===utter)onEnd();};
    utter.onerror=()=>{if(currentReading===utter){showToast('Thiết bị chưa có giọng đọc phù hợp.');stopSpeech();}};
    window.speechSynthesis.speak(utter);
  }
  function startAutoReadQuotes(items, btn) {
    if (!items || !items.length) {
      showToast('Không có lời dạy nào để đọc');
      return;
    }
    stopLogoVoice();
    stopSpeech();
    const state = { items, index: 0, btn, active: true };
    autoReadState = state;
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    setButtonIconLabel(btn, 'pause', 'Dừng đọc tự động', 15);

    const speakNext = () => {
      if (!state.active || autoReadState !== state) return;
      if (state.index >= state.items.length) {
        stopSpeech();
        showToast('Đã đọc hết các lời dạy trong mục này');
        return;
      }
      const item = state.items[state.index];
      const bq = item.querySelector('blockquote');
      const cite = item.querySelector('cite');
      const text = `${bq ? bq.textContent.trim() : ''} ${cite ? cite.textContent.trim() : ''}`.trim();
      clearSpeakingHighlight();
      item.classList.add('is-speaking');
      activeSpeakingItem = item;
      item.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });

      readOut(text,item.dataset.audio,()=>{
        if (autoReadState !== state) return;
        state.index += 1;
        setTimeout(speakNext, 260);
      });
    };

    speakNext();
  }

  function toggleSpeak(text, btn, src) {
    if (activeSpeakBtn === btn) {
      stopLogoVoice();
      stopSpeech();
      return;
    }
    stopLogoVoice();
    stopSpeech();
    activeSpeakBtn = btn;
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    setButtonIconLabel(btn, 'pause', 'Dừng đọc', 13);
    readOut(text,src,stopSpeech);
  }

  function getBookmarks() {
    return storageGet('cham_bookmarks', []);
  }

  function updateBookmarkBadge() {
    const badge = document.getElementById('bookmark-count');
    if (!badge) return;
    const count = getBookmarks().length;
    badge.textContent = String(count);
    badge.hidden = count === 0;
  }

  function toggleBookmark(entry, btn) {
    const list = getBookmarks();
    const idx = list.findIndex((b) => b.id === entry.id);
    if (idx >= 0) {
      list.splice(idx, 1);
      storageSet('cham_bookmarks', list);
      if (btn) {
        btn.classList.remove('active');
        btn.setAttribute('aria-pressed', 'false');
        setButtonIconLabel(btn, 'bookmark', 'Lưu', 13);
      }
      showToast('Đã bỏ khỏi Góc lưu trữ');
    } else {
      list.unshift(entry);
      storageSet('cham_bookmarks', list);
      if (btn) {
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
        setButtonIconLabel(btn, 'bookmarkFilled', 'Đã lưu', 13);
      }
      showToast('Đã lưu vào Góc lưu trữ');
    }
    updateBookmarkBadge();
  }

  function openBookmarksModal() {
    closeReaderPopover();
    closeMobileDrawer(false);
    const list = getBookmarks();
    if (!list.length) {
      openModal(`
        <span class="card-tag">Góc lưu trữ của tôi</span>
        <h2 style="font-family:var(--font-display);font-size:1.75rem;color:var(--crimson);margin-bottom:10px;padding-right:38px;">Chưa có mục nào được lưu</h2>
        <p style="color:var(--ink-muted);">Nhấn nút <strong>Lưu</strong> ở bất kỳ lời dạy của Bác hoặc bài thơ Ngữ văn 12 nào để lưu lại xem khi ôn tập.</p>
      `);
      return;
    }
    openModal(`
      <span class="card-tag">Góc lưu trữ của tôi (${list.length})</span>
      <h2 style="font-family:var(--font-display);font-size:1.75rem;color:var(--crimson);margin-bottom:16px;padding-right:38px;">Lời dạy &amp; Thi phẩm đã lưu</h2>
      <div class="quote-list" id="bookmarks-modal-list">
        ${list.map((b, i) => `
          <div class="bookmark-list-item">
            <div>
              <span class="card-tag" style="margin-bottom:4px;">${escapeHtml(b.kind)}</span>
              <p style="font-family:var(--font-display);font-size:1.08rem;line-height:1.55;margin-bottom:4px;">${escapeHtml(b.text)}</p>
              <cite style="font-size:0.8rem;color:var(--bronze-dark);">${escapeHtml(b.source)}</cite>
            </div>
            <button type="button" class="mini-action-btn" data-bm-rm="${i}" aria-label="Xóa mục đã lưu">${icon('close', 13)}<span>Xóa</span></button>
          </div>
        `).join('')}
      </div>
    `);
    modalContent.querySelectorAll('[data-bm-rm]').forEach((rmBtn) => {
      rmBtn.addEventListener('click', () => {
        const idx = Number(rmBtn.getAttribute('data-bm-rm'));
        const cur = getBookmarks();
        cur.splice(idx, 1);
        storageSet('cham_bookmarks', cur);
        updateBookmarkBadge();
        initCopyQuoteButtons();
        openBookmarksModal();
      });
    });
  }

  ['open-bookmarks-btn', 'mobile-reader-bookmarks-btn'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', openBookmarksModal);
  });
  updateBookmarkBadge();

  function initCopyQuoteButtons() {
    const saved = getBookmarks();

    // Update existing bookmark states in case modal removed items
    appMain.querySelectorAll('.quote-item').forEach((item) => {
      const bq = item.querySelector('blockquote');
      if (!bq) return;
      const cite = item.querySelector('cite');
      const text = bq.textContent.trim();
      const source = cite ? cite.textContent.trim() : 'Trích dẫn CHẠM';
      const id = `q:${text.slice(0, 48)}`;
      const isSaved = saved.some((b) => b.id === id);

      const existingBar = item.querySelector('.quote-actions');
      if (existingBar) {
        const bmBtn = existingBar.querySelector('[data-role="bm"]');
        if (bmBtn) {
          bmBtn.classList.toggle('active', isSaved);
          bmBtn.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
          setButtonIconLabel(bmBtn, isSaved ? 'bookmarkFilled' : 'bookmark', isSaved ? 'Đã lưu' : 'Lưu', 13);
        }
        return;
      }

      const bar = document.createElement('div');
      bar.className = 'quote-actions';

      const speakBtn = document.createElement('button');
      speakBtn.type = 'button';
      speakBtn.className = 'mini-action-btn';
      speakBtn.setAttribute('aria-pressed', 'false');
      setButtonIconLabel(speakBtn, 'volume', 'Nghe đọc', 13);
      speakBtn.addEventListener('click', () => toggleSpeak(`${text} ${source}`, speakBtn, item.dataset.audio));

      const bmBtn = document.createElement('button');
      bmBtn.type = 'button';
      bmBtn.className = `mini-action-btn ${isSaved ? 'active' : ''}`;
      bmBtn.setAttribute('data-role', 'bm');
      bmBtn.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
      setButtonIconLabel(bmBtn, isSaved ? 'bookmarkFilled' : 'bookmark', isSaved ? 'Đã lưu' : 'Lưu', 13);
      bmBtn.addEventListener('click', () => toggleBookmark({ id, kind: 'Lời dạy / Trích dẫn', text, source }, bmBtn));

      const cpBtn = document.createElement('button');
      cpBtn.type = 'button';
      cpBtn.className = 'mini-action-btn';
      setButtonIconLabel(cpBtn, 'copy', 'Sao chép', 13);
      cpBtn.addEventListener('click', () => {
        copyText(`${text}\n${source}`, 'Đã sao chép trích dẫn');
        setButtonIconLabel(cpBtn, 'check', 'Đã chép', 13);
        setTimeout(() => setButtonIconLabel(cpBtn, 'copy', 'Sao chép', 13), 1600);
      });

      bar.append(speakBtn, bmBtn, cpBtn);
      item.appendChild(bar);
    });

    appMain.querySelectorAll('.poem-box').forEach((box) => {
      const titleEl = box.querySelector('h3, h4');
      const title = titleEl ? titleEl.textContent.trim() : 'Thi phẩm';
      const text = [...box.querySelectorAll('.poem-stanza')].map(el=>el.textContent.trim()).join('\n\n');
      const id = `p:${title}`;
      const isSaved = saved.some((b) => b.id === id);

      const existingBar = box.querySelector('.poem-actions');
      if (existingBar) {
        const bmBtn = existingBar.querySelector('[data-role="bm"]');
        if (bmBtn) {
          bmBtn.classList.toggle('active', isSaved);
          bmBtn.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
          setButtonIconLabel(bmBtn, isSaved ? 'bookmarkFilled' : 'bookmark', isSaved ? 'Đã lưu' : 'Lưu', 13);
        }
        return;
      }

      const bar = document.createElement('div');
      bar.className = 'poem-actions';

      const speakBtn = document.createElement('button');
      speakBtn.type = 'button';
      speakBtn.className = 'mini-action-btn';
      speakBtn.setAttribute('aria-pressed', 'false');
      setButtonIconLabel(speakBtn, 'volume', 'Nghe đọc', 13);
      speakBtn.addEventListener('click', () => toggleSpeak(`${title}. ${text}`, speakBtn, box.dataset.audio));

      const bmBtn = document.createElement('button');
      bmBtn.type = 'button';
      bmBtn.className = `mini-action-btn ${isSaved ? 'active' : ''}`;
      bmBtn.setAttribute('data-role', 'bm');
      bmBtn.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
      setButtonIconLabel(bmBtn, isSaved ? 'bookmarkFilled' : 'bookmark', isSaved ? 'Đã lưu' : 'Lưu', 13);
      bmBtn.addEventListener('click', () => toggleBookmark({ id, kind: 'Thi phẩm', text: text.slice(0, 180), source: title }, bmBtn));

      const cpBtn = document.createElement('button');
      cpBtn.type = 'button';
      cpBtn.className = 'mini-action-btn';
      setButtonIconLabel(cpBtn, 'copy', 'Sao chép', 13);
      cpBtn.addEventListener('click', () => {
        copyText(`${title}\n${text}`, 'Đã sao chép bài thơ');
        setButtonIconLabel(cpBtn, 'check', 'Đã chép', 13);
        setTimeout(() => setButtonIconLabel(cpBtn, 'copy', 'Sao chép', 13), 1600);
      });

      bar.append(speakBtn, bmBtn, cpBtn);
      box.appendChild(bar);
    });
  }

  /* ========================================================================
     11. QUICK SEARCH (Ctrl+K) — Accent-Insensitive Vietnamese Normalization
     ======================================================================== */
  function buildSearchIndex() {
    const items = [];
    const data = window.CHAM_DATA || {};
    const sectionMap = [
      { key: 'loiBac', hash: 'loi-bac', label: 'Lời Bác Sáng Đời Ta' },
      { key: 'hocThoVan', hash: 'hoc-tho-van', label: 'Học Thơ Văn Bác Hồ' },
      { key: 'tuHaoTphcm', hash: 'tu-hao-tphcm', label: 'Tự Hào Thành Phố Mang Tên Bác' },
      { key: 'khongGianTruongEm', hash: 'khong-gian-truong-em', label: 'Không Gian Văn Hóa Trường Em' }
    ];

    function push(entry) {
      items.push({
        ...entry,
        _norm: normalizeVi(`${entry.meta || ''} ${entry.title || ''} ${entry.snippet || ''}`)
      });
    }

    // Prioritize interactive 3D heritage models and logo story above long section snippets
    if (data.brand && data.brand.logoStory) {
      const ls = data.brand.logoStory;
      push({
        hash: 'home',
        bandId: null,
        action: 'logo-story',
        meta: 'Biểu trưng CHẠM • Thuyết minh logo',
        title: ls.title,
        snippet: `${ls.buttonLabel} ${ls.intro} ${(ls.pillars || []).map((p) => `${p.label}: ${p.desc}`).join(' ')}`
      });
    }

    const meta3D = window.CHAM_DATA.site.modelMeta;
    data.site.home.models.forEach((modelKey) => {
      const m = meta3D[modelKey];
      if (!m) return;
      push({
        hash: 'home',
        bandId: null,
        action: '3d-model',
        modelKey,
        meta: 'Mô hình 3D di sản TP.HCM',
        title: m.name,
        snippet: m.desc || ''
      });
    });

    sectionMap.forEach(({ key, hash, label }) => {
      const sec = data[key];
      if (!sec || !sec.bands) return;
      sec.bands.forEach((b) => {
        push({
          hash,
          bandId: b.id,
          meta: b.num ? `${label} • ${b.num}` : label,
          title: b.title,
          snippet: b.subtitle || ''
        });
        if (b.quotes) {
          b.quotes.forEach((q) =>
            push({ hash, bandId: b.id, meta: `${label} • Trích dẫn`, title: q.source, snippet: q.text })
          );
        }
        if (b.quoteGroups) {
          b.quoteGroups.forEach((g) => {
            (g.quotes || []).forEach((q) =>
              push({ hash, bandId: b.id, meta: `${label} • ${g.label}`, title: q.source, snippet: q.text })
            );
          });
        }
        if (b.books) {
          b.books.forEach((bk) =>
            push({
              hash,
              bandId: b.id,
              meta: `${label} • ${bk.tag}`,
              title: bk.title,
              snippet: `${bk.desc || ''} ${(bk.intro || []).join(' ')} ${bk.sourceCredit || ''}`
            })
          );
        }
        if (b.summaryTable && b.summaryTable.rows) {
          b.summaryTable.rows.forEach((row) =>
            push({
              hash,
              bandId: row.bandId || b.id,
              meta: `${label} • Tổng hợp tác phẩm`,
              title: `${row.title} (${row.year})`,
              snippet: `${row.genre} — ${row.core}`
            })
          );
        }
        if (b.sourcesTable && b.sourcesTable.rows) {
          b.sourcesTable.rows.forEach((row) =>
            push({
              hash,
              bandId: b.id,
              meta: `${label} • ${row.type}`,
              title: row.name,
              snippet: row.focus
            })
          );
        }
        if (b.journeyInfographic && b.journeyInfographic.milestones) {
          b.journeyInfographic.milestones.forEach((m) =>
            push({
              hash,
              bandId: b.id,
              meta: `${label} • Mốc ${m.year} (${m.place})`,
              title: m.title,
              snippet: `${m.desc} ${m.significance || ''}`
            })
          );
        }
        if (b.urbanPoster && b.urbanPoster.items) {
          b.urbanPoster.items.forEach((u) =>
            push({
              hash,
              bandId: b.id,
              meta: `${label} • ${b.urbanPoster.title}`,
              title: u.title,
              snippet: `${u.situation} ${u.action}`
            })
          );
        }
        if (b.citizenInfographic && b.citizenInfographic.pillars) {
          b.citizenInfographic.pillars.forEach((pl) =>
            push({
              hash,
              bandId: b.id,
              meta: `${label} • ${b.citizenInfographic.title}`,
              title: pl.title,
              snippet: `${pl.rule} ${pl.action}`
            })
          );
        }
        if (b.work) {
          push({
            hash,
            bandId: b.id,
            meta: `${label} • Học liệu văn học`,
            title: b.title,
            snippet: `${b.work.summary || ''} ${b.work.quote || ''}`
          });
        }
        if (b.poem) {
          push({
            hash,
            bandId: b.id,
            meta: `${label} • Thi phẩm`,
            title: b.poem.title,
            snippet: `${b.poem.analysis || ''} ${b.poem.text || ''}`
          });
        }
        if (b.items) {
          b.items.forEach((it) =>
            push({
              hash,
              bandId: b.id,
              itemId: ['creative','collection'].includes(b.type)?it.id:null,
              meta: `${label} • ${it.tag || it.kind || it.category || ''}`,
              title: it.title,
              snippet: [it.desc,it.body].filter(Boolean).join(' ')
            })
          );
        }
      });
    });

    if (data.mapIntro) {
      push({
        hash: 'ban-do-diem-cham',
        bandId: null,
        meta: 'Bản đồ điểm chạm',
        title: data.mapIntro.title,
        snippet: data.mapIntro.lead
      });
      (data.mapIntro.mapMergerFacts || []).forEach((f) => {
        push({
          hash: 'ban-do-diem-cham',
          bandId: null,
          meta: `Bản đồ • ${f.label}`,
          title: f.value,
          snippet: f.sub || ''
        });
      });
    }

    (data.touchpoints || []).forEach((tp) => {
      push({
        hash: 'ban-do-diem-cham',
        bandId: null,
        meta: 'Bản đồ điểm chạm',
        title: `${tp.name} – ${tp.district}`,
        snippet: `${tp.landmark || ''} ${tp.mergerNote || ''} ${tp.summary || ''}`
      });
    });

    push({
      hash: 'ket-noi',
      bandId: null,
      meta: 'Tương tác',
      title: 'Kết nối, Trò chơi trí tuệ & Gửi bài',
      snippet: 'Thư cảm nhận, 5 câu hỏi trắc nghiệm và gửi tác phẩm cho CHẠM.'
    });

    return items;
  }

  const searchOverlay = document.getElementById('search-overlay');
  const searchInput = document.getElementById('quick-search-input');
  const searchResults = document.getElementById('quick-search-results');
  const openSearchBtn = document.getElementById('open-search-btn');
  const mobileSearchBtn = document.getElementById('mobile-search-btn');
  const closeSearchBtn = document.getElementById('close-search-btn');
  let searchIndex = null;
  let selectedSearchIdx = -1;

  function updateSearchSelection() {
    if (!searchResults) return;
    const btns = searchResults.querySelectorAll('.search-result-item');
    btns.forEach((b, i) => {
      const active = i === selectedSearchIdx;
      b.classList.toggle('is-selected', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
      if (active) b.scrollIntoView({ block: 'nearest' });
    });
  }

  function renderSearchResults(query) {
    if (!searchResults) return;
    if (!searchIndex) searchIndex = buildSearchIndex();
    selectedSearchIdx = -1;
    const normQuery = normalizeVi(query.trim());
    const matches = normQuery
      ? searchIndex.filter((it) => it._norm.includes(normQuery))
      : searchIndex.slice(0, 8);

    if (!matches.length) {
      searchResults.innerHTML = `<div class="search-empty">Không tìm thấy nội dung phù hợp với “${escapeHtml(query)}”.</div>`;
      return;
    }

    const visible = matches.slice(0, 14);
    searchResults.innerHTML = visible
      .map(
        (m, i) => `
          <button type="button" class="search-result-item" data-s-idx="${i}" role="option" aria-selected="false">
            <span class="search-result-meta">${escapeHtml(m.meta)}</span>
            <span class="search-result-title">${escapeHtml(m.title)}</span>
            <span class="search-result-snippet">${escapeHtml((m.snippet || '').slice(0, 115))}${(m.snippet || '').length > 115 ? '…' : ''}</span>
          </button>
        `
      )
      .join('');

    searchResults.querySelectorAll('.search-result-item').forEach((btn, i) => {
      btn.addEventListener('click', () => {
        const picked = visible[i];
        closeSearch();
        if (picked.action === 'logo-story') {
          if ((window.location.hash || '#home') !== '#home') {
            window.location.hash = '#home';
            setTimeout(openLogoStoryModal, 100);
          } else {
            openLogoStoryModal();
          }
          return;
        }
        if (picked.action === '3d-model' && picked.modelKey) {
          const activateHomeModel = () => {
            const shell = document.getElementById('home-3d-shell');
            if (shell) {
              shell.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
            }
            const tabBtn = document.querySelector(`#home-3d-tabs .viewer-tab-btn[data-model="${picked.modelKey}"]`);
            if (tabBtn) tabBtn.click();
          };
          if ((window.location.hash || '#home') !== '#home') {
            window.location.hash = '#home';
            setTimeout(activateHomeModel, 160);
          } else {
            activateHomeModel();
          }
          return;
        }
        const targetHash = `#${picked.hash}${picked.bandId?'/'+picked.bandId:''}${picked.itemId?'/'+picked.itemId:''}`;
        const alreadyOnPage = (window.location.hash || '#home') === targetHash;
        window.location.hash = targetHash;
        if (picked.bandId && !picked.itemId) {
          setTimeout(() => {
            const target = document.getElementById(picked.bandId);
            if (target) {
              target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
            }
          }, alreadyOnPage ? 40 : 140);
        }
      });
    });
  }

  function openSearch() {
    if (!searchOverlay) return;
    closeMobileDrawer(false);
    closeReaderPopover();
    searchOverlay.classList.add('open');
    searchOverlay.setAttribute('aria-hidden', 'false');
    renderSearchResults(searchInput ? searchInput.value : '');
    setTimeout(() => searchInput && searchInput.focus(), 40);
  }

  function closeSearch() {
    if (!searchOverlay || !searchOverlay.classList.contains('open')) return;
    searchOverlay.classList.remove('open');
    searchOverlay.setAttribute('aria-hidden', 'true');
  }

  if (openSearchBtn) openSearchBtn.addEventListener('click', openSearch);
  if (mobileSearchBtn) mobileSearchBtn.addEventListener('click', openSearch);
  if (closeSearchBtn) closeSearchBtn.addEventListener('click', closeSearch);
  if (searchOverlay) {
    searchOverlay.addEventListener('click', (e) => {
      if (e.target === searchOverlay) closeSearch();
    });
  }
  if (searchInput) {
    searchInput.addEventListener('input', (e) => renderSearchResults(e.target.value));
    searchInput.addEventListener('keydown', (e) => {
      if (!searchResults) return;
      const btns = searchResults.querySelectorAll('.search-result-item');
      if (!btns.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        selectedSearchIdx = (selectedSearchIdx + 1) % btns.length;
        updateSearchSelection();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        selectedSearchIdx = selectedSearchIdx <= 0 ? btns.length - 1 : selectedSearchIdx - 1;
        updateSearchSelection();
      } else if (e.key === 'Enter' && selectedSearchIdx >= 0) {
        e.preventDefault();
        btns[selectedSearchIdx].click();
      }
    });
  }

  // Global keyboard shortcuts (Ctrl+K, Escape, Lightbox Left/Right)
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
      return;
    }
    if (e.key === 'Escape') {
      if (searchOverlay && searchOverlay.classList.contains('open')) closeSearch();
      else if (modalBackdrop && modalBackdrop.classList.contains('open')) closeModal();
      else if (isDrawerOpen()) closeMobileDrawer(true);
      else if (isReaderPopoverOpen()) closeReaderPopover();
      return;
    }
    if (modalBackdrop && modalBackdrop.classList.contains('open') && activeLightboxNav) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        activeLightboxNav.prev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        activeLightboxNav.next();
      }
    }
  });

  /* ========================================================================
     12. SCROLL PROGRESS, BAND SCROLL-SPY & SAFE SCROLL REVEAL
     ======================================================================== */
  function initBandScrollSpy() {
    if (bandSpyObserver) {
      bandSpyObserver.disconnect();
      bandSpyObserver = null;
    }
    const chips = appMain.querySelectorAll('.band-chip[data-scroll-to]');
    const sections = appMain.querySelectorAll('.band-section[id]');
    if (!chips.length || !sections.length || !('IntersectionObserver' in window)) return;

    bandSpyObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            chips.forEach((c) => {
              const active = c.getAttribute('data-scroll-to') === id;
              c.classList.toggle('active', active);
              c.setAttribute('aria-current', active ? 'true' : 'false');
              if (active) {
                const list=c.parentElement;
                const rect=c.getBoundingClientRect(), bounds=list.getBoundingClientRect();
                const delta=Math.min(0,rect.left-bounds.left)||Math.max(0,rect.right-bounds.right);
                if(delta)list.scrollBy({left:delta,behavior:isPreview||prefersReducedMotion()?'instant':'smooth'});
              }
            });
          }
        });
      },
      { rootMargin: '-120px 0px -55% 0px', threshold: 0 }
    );
    sections.forEach((sec) => bandSpyObserver.observe(sec));
  }

  function initScrollReveal() {
    cleanupScrollReveal();
    const reduced = isPreview || prefersReducedMotion();
    const siteFooter = document.querySelector('.site-footer');

    // Auto-annotate BOTH large blocks and small elements across #app-main & footer
    // (strictly skipping Hero #home-opening-stage / .opening-edition & .page-masthead)
    function isInsideStaticTop(el) {
      return Boolean(el.closest('#home-opening-stage, .opening-edition, .page-masthead'));
    }

    function tagReveal(root, selector, kind) {
      if (!root) return;
      root.querySelectorAll(selector).forEach((el) => {
        if (isInsideStaticTop(el)) return;
        // Skip descendants inside an already-tagged [data-reveal] ancestor to avoid double opacity fading
        if (el.parentElement && el.parentElement.closest('[data-reveal]')) return;
        if (!el.hasAttribute('data-reveal')) {
          el.setAttribute('data-reveal', kind);
        }
      });
    }

    // Large structural blocks
    tagReveal(
      appMain,
      '.section-header, .chapter-banner-card, .manifesto-prose, .manifesto-art-card, .mosaic-tile, .viewer-3d-shell, .channel-card, .band-header, .art-plate, .media-card, .poem-box, .quiz-box, .form-panel, .map-board, .touchpoint-detail-card, .editorial-table-wrap, .journey-step, .urban-card, .citizen-pillar, .ebook-callout, .book-showcase-card',
      'up'
    );
    tagReveal(siteFooter, '.footer-grid > div', 'up');

    // Smaller content details (subtle directional entrance/exit)
    tagReveal(
      appMain,
      '.section-lead, .manifesto-prose p, .manifesto-slogan, .manifesto-links a, .editorial-note, .editorial-entry, .quote-item, .chapter-banner-info h3, .chapter-banner-info p, .chapter-banner-cta, .channel-head, .channel-desc, .channel-link-cta, .band-subtitle, .map-merger-item',
      'up'
    );
    tagReveal(siteFooter, '.footer-links li, .footer-bottom span', 'up');

    appMain.querySelectorAll('.band-title').forEach((el) => {
      if (!el.hasAttribute('data-typewriter')) {
        el.setAttribute('data-typewriter', '');
      }
    });

    const twTargets = appMain.querySelectorAll('[data-typewriter]');
    const revealTargets = Array.from(document.querySelectorAll('#app-main [data-reveal], .site-footer [data-reveal]')).filter(
      (el) => !isInsideStaticTop(el)
    );

    // Prepare zero-CLS typewriter markup
    const twItems = [];
    twTargets.forEach((heading) => {
      const fullText = (heading.getAttribute('data-tw-text') || heading.textContent || '').trim();
      if (!fullText) return;
      heading.setAttribute('data-tw-text', fullText);
      heading.setAttribute('aria-label', fullText);
      heading.innerHTML = `<span class="tw-wrap"><span class="tw-ghost" aria-hidden="true">${escapeHtml(fullText)}</span><span class="tw-live" aria-hidden="true"><span class="tw-text"></span><span class="tw-caret"></span></span></span>`;
      const textEl = heading.querySelector('.tw-text');
      const caretEl = heading.querySelector('.tw-caret');
      twItems.push({ el: heading, textEl, caretEl, fullText, timers: new Set(), active: false });
    });

    function stopTypewriterItem(item) {
      item.timers.forEach((t) => {
        clearTimeout(t);
        typewriterTimers.delete(t);
      });
      item.timers.clear();
      item.active = false;
      item.el.dataset.twActive = '0';
      if (item.textEl) item.textEl.textContent = '';
      if (item.caretEl) item.caretEl.classList.remove('is-done');
    }

    function runTypewriter(item) {
      if (item.active || !item.textEl) return;
      stopTypewriterItem(item);
      item.active = true;
      item.el.dataset.twActive = '1';
      if (reduced) {
        item.textEl.textContent = item.fullText;
        if (item.caretEl) item.caretEl.classList.add('is-done');
        return;
      }
      const speed = Math.max(11, Math.min(24, Math.floor(720 / Math.max(1, item.fullText.length))));
      let pos = 0;
      const step = (prevTimer) => {
        if (prevTimer) {
          item.timers.delete(prevTimer);
          typewriterTimers.delete(prevTimer);
        }
        if (!item.el.isConnected || !item.active) return;
        pos++;
        item.textEl.textContent = item.fullText.slice(0, pos);
        if (pos < item.fullText.length) {
          let nextTimer = null;
          nextTimer = setTimeout(() => step(nextTimer), speed);
          item.timers.add(nextTimer);
          typewriterTimers.add(nextTimer);
        } else if (item.caretEl) {
          let doneTimer = null;
          doneTimer = setTimeout(() => {
            item.timers.delete(doneTimer);
            typewriterTimers.delete(doneTimer);
            if (item.active && item.caretEl) item.caretEl.classList.add('is-done');
          }, 500);
          item.timers.add(doneTimer);
          typewriterTimers.add(doneTimer);
        }
      };
      step(null);
    }

    if (reduced) {
      document.body.classList.remove('has-reveal-motion');
      twItems.forEach((it) => runTypewriter(it));
      revealTargets.forEach((el) => el.classList.add('is-revealed'));
      return;
    }

    document.body.classList.add('has-reveal-motion');

    // Stagger sibling reveal delays (capped at 250ms for crisp bidirectional feel)
    revealTargets.forEach((el, idx) => {
      const parent = el.parentElement;
      const sibIndex = parent
        ? Array.from(parent.children).filter((ch) => ch.hasAttribute && ch.hasAttribute('data-reveal')).indexOf(el)
        : idx;
      const delayIdx = sibIndex >= 0 ? sibIndex : idx;
      el.style.setProperty('--reveal-delay', `${Math.min(250, (delayIdx % 6) * 50)}ms`);
    });

    const vh = window.innerHeight || document.documentElement.clientHeight || 800;

    // Initial viewport pass so elements already visible render immediately
    twItems.forEach((it) => {
      const rect = it.el.getBoundingClientRect();
      if (rect.top < vh && rect.bottom > 0) {
        it.active = true;
        it.el.dataset.twActive = '1';
        if (it.textEl) it.textEl.textContent = it.fullText;
        if (it.caretEl) it.caretEl.classList.add('is-done');
      }
    });
    revealTargets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh && rect.bottom > 0) {
        el.classList.add('is-revealed');
        el.removeAttribute('data-reveal-from');
      } else {
        el.dataset.revealFrom = rect.top < 0 ? 'top' : 'bottom';
      }
    });

    if ('IntersectionObserver' in window) {
      twObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const match = twItems.find((it) => it.el === entry.target);
            if (!match) return;
            if (entry.isIntersecting) {
              runTypewriter(match);
            } else {
              stopTypewriterItem(match);
            }
          });
        },
        { threshold: 0.15, rootMargin: '0px 0px -2% 0px' }
      );
      twItems.forEach((it) => twObserver.observe(it.el));

      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const el = entry.target;
            if (entry.isIntersecting) {
              el.classList.add('is-revealed');
              el.removeAttribute('data-reveal-from');
            } else {
              el.classList.remove('is-revealed');
              el.dataset.revealFrom = entry.boundingClientRect.top < 0 ? 'top' : 'bottom';
            }
          });
        },
        { threshold: 0.04, rootMargin: '0px 0px -2% 0px' }
      );
      revealTargets.forEach((el) => revealObserver.observe(el));
    } else {
      twItems.forEach((it) => runTypewriter(it));
      revealTargets.forEach((el) => el.classList.add('is-revealed'));
    }

    // One-shot 800ms safety sweep for already-visible elements (no per-frame scroll layout thrash)
    revealSweepTimer = setTimeout(() => {
      const curVh = window.innerHeight || vh;
      revealTargets.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < curVh * 0.98 && rect.bottom > curVh * 0.02) {
          el.classList.add('is-revealed');
          el.removeAttribute('data-reveal-from');
        }
      });
    }, 800);
  }

  const progressBar = document.getElementById('reading-progress');
  const siteHeader = document.querySelector('.site-header');
  const backToTopBtn = document.getElementById('back-to-top-btn');
  let cachedDocHeight = 0;
  let globalScrollRaf = null;
  let globalWinW = window.innerWidth;
  let globalWinH = window.innerHeight;

  function refreshDocHeight() {
    cachedDocHeight = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function updateGlobalScrollUI() {
    globalScrollRaf = null;
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const scale = cachedDocHeight > 0 ? Math.min(1, Math.max(0, scrollTop / cachedDocHeight)) : 0;
    if (progressBar) progressBar.style.transform = `scaleX(${scale.toFixed(4)})`;
    if (siteHeader) siteHeader.classList.toggle('scrolled', scrollTop > 16);
    if (backToTopBtn) backToTopBtn.classList.toggle('show', scrollTop > 280);
  }

  function onGlobalScroll() {
    if (globalScrollRaf !== null) return;
    globalScrollRaf = requestAnimationFrame(updateGlobalScrollUI);
  }

  window.addEventListener('scroll', onGlobalScroll, { passive: true });
  window.addEventListener(
    'resize',
    () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (Math.abs(w - globalWinW) < 2 && Math.abs(h - globalWinH) < 160) return;
      globalWinW = w;
      globalWinH = h;
      refreshDocHeight();
      onGlobalScroll();
    },
    { passive: true }
  );
  window.addEventListener('load', () => {
    refreshDocHeight();
    updateGlobalScrollUI();
  });
  if (typeof ResizeObserver !== 'undefined' && appMain) {
    new ResizeObserver(() => {
      refreshDocHeight();
      onGlobalScroll();
    }).observe(appMain);
  }

  if (backToTopBtn) {
    backToTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    });
  }

  /* ========================================================================
     13. ROUTER
     ======================================================================== */
  function syncNavState(hash) {
    const targetHref = `#${hash}`;
    navLinks.forEach((link) => {
      const active = link.getAttribute('href') === targetHref;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    mobileNavLinks.forEach((link) => {
      const active = link.getAttribute('href') === targetHref;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function route(request) {
    const target=typeof request==='string'?request:(location.hash||'#home').slice(1);
    const [hash='home',bandId,itemId]=target.split('/');
    routeVersion++;
    shelfCleanup?.();
    lazyObservers.forEach(o=>o.disconnect());lazyObservers=[];
    Reading.syncChrome(window.CHAM_DATA);
    syncNavState(hash);
    closeMobileDrawer(false);
    closeReaderPopover();
    closeModal();
    cleanupActive3D();
    cleanupScrollReveal();
    if (cleanupWelcomeScroll) {
      cleanupWelcomeScroll();
      cleanupWelcomeScroll = null;
    }
    stopLogoVoice();
    stopSpeech();

    try {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch (_) {
      window.scrollTo(0, 0);
    }

    if (!isPreview && !prefersReducedMotion()) {
      appMain.classList.remove('page-enter');
      void appMain.offsetWidth;
      appMain.classList.add('page-enter');
    }

    if(isPreview&&hash==='studio') {
      appMain.innerHTML='<div class="model-stage">'+render3DViewerHTML('studio',[bandId],bandId)+'</div>';
      wire3DViewer('studio',bandId);
    }
    else if(itemId) Reading.article(appMain,hash,bandId,itemId,copyText,toggleSpeak);
    else if (hash === 'loi-bac') renderUnifiedBandPage('loiBac', 'lb');
    else if (hash === 'hoc-tho-van') renderUnifiedBandPage('hocThoVan', 'hv');
    else if (hash === 'tu-hao-tphcm') renderUnifiedBandPage('tuHaoTphcm', 'th');
    else if (hash === 'khong-gian-truong-em') renderUnifiedBandPage('khongGianTruongEm', 'te');
    else if (hash === 'ban-do-diem-cham') renderMapPage();
    else if (hash === 'ket-noi') renderConnectPage();
    else renderHome();

    shelfCleanup=Reading.shelves(appMain,icon,isPreview);
    initScrollReveal();
    initCopyQuoteButtons();
    initBandScrollSpy();
    refreshDocHeight();
    updateGlobalScrollUI();
    if(bandId&&!itemId)document.getElementById(bandId)?.scrollIntoView({block:'start',behavior:'instant'});
  }

  window.addEventListener('message',event=>{
    if(!isPreview||event.source!==parent||event.origin!==location.origin||event.data?.type!=='cham-preview')return;
    const message=previewSelection=event.data;
    window.CHAM_DATA=message.data;searchIndex=null;
    document.body.classList.toggle('studio-preview',message.key==='studio');
    if(message.key==='studio') {
      const tab=document.querySelector('#studio-3d-tabs button');
      if(tab) {
        tab.dataset.model=message.anchor;
        tab.textContent=message.data.site.modelMeta[message.anchor].name;
        tab.click();
      } else route('studio/'+message.anchor);
      return;
    }
    const oldScroll=scrollY, oldTarget=window.previewTarget;
    const target=message.hash+'/'+(message.anchor||'');
    const section=window.CHAM_DATA[message.key];
    const band=section?.bands?.find(b=>b.id===message.anchor);
    const article=message.item&&['creative','collection'].includes(band?.type);
    const fullTarget=article?target+'/'+message.item:target;
    route(fullTarget);
    const selection=[fullTarget,message.tab,message.path].join(':');
    window.previewTarget=selection;
    const anchor=document.getElementById(message.anchor);
    const shelf=anchor?.querySelector('[data-shelf]');
    const card=/\.(items|books)\.\d+$|^(initialReflections|site\.connect\.behind)\.\d+$/.test(message.path)
      ? shelf?.children[message.index] : null;
    if(card)card.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
    const groupIndex=message.path.match(/\.quoteGroups\.(\d+)/)?.[1];
    const block=groupIndex==null?anchor:anchor?.querySelectorAll('.quote-group-block')[Number(groupIndex)];
    if(/\.quotes\.\d+$/.test(message.path)) {
      const selected=block?.querySelectorAll('.quote-item')[message.index];
      selected?.classList.add('is-speaking');
      selected?.scrollIntoView({block:'center',behavior:'instant'});
    } else if(groupIndex!=null)block?.scrollIntoView({block:'start',behavior:'instant'});
    if(oldTarget===selection)window.scrollTo({top:oldScroll,behavior:'instant'});
    else if(message.key==='home'&&message.tab===2)document.querySelector('.welcome-greeting')?.scrollIntoView({block:'center',behavior:'instant'});
    if(message.key==='home'&&message.tab===1)openLogoStoryModal();
  });

  window.addEventListener('hashchange', route);
  window.addEventListener('DOMContentLoaded', route);
})();
