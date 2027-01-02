/* ==========================================================================
   CHẠM - Bản đồ Điểm chạm Thành phố Bác (Real vn.svg Vector Cartography)
   Post-01/07/2025 boundaries: NQ 202/2025/QH15 & 1685/NQ-UBTVQH15
   Base geometry: Simplemaps (assets/maps/vn.svg -> js/vn-map-paths.js)
   ========================================================================== */

window.CHAM_MAP = (function () {
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const MERGED_HCMC_IDS = new Set(['VNSG', 'VN57', 'VN43']);
  const NEIGHBOR_IDS = new Set([
    'VN37', 'VN41', // Tây Ninh (merged)
    'VN39', 'VN58', // Đồng Nai (merged)
    'VN45', 'VN46', // Đồng Tháp (merged)
    'VN35', 'VN72', 'VN40' // Lâm Đồng (merged)
  ]);

  const VIEW_MODES = [
    {
      id: 'hcmc',
      label: 'TP.HCM mở rộng',
      viewBox: '510 764 112 96',
      aria: 'Bản đồ TP. Hồ Chí Minh mở rộng sau sáp nhập 01/07/2025'
    },
    {
      id: 'focus',
      label: '5 điểm chạm',
      viewBox: '526 794 46 38',
      aria: 'Cận cảnh 5 điểm chạm văn hóa tại TP. Hồ Chí Minh'
    },
    {
      id: 'vietnam',
      label: 'Việt Nam (34 tỉnh)',
      title: 'Việt Nam (34 tỉnh, thành)',
      viewBox: '240 42 500 925',
      aria: 'Bản đồ Việt Nam 34 tỉnh, thành sau sáp nhập 01/07/2025'
    }
  ];

  // Fanned callout targets for non-overlapping labels in both zoomed views
  const CALLOUTS = {
    hcmc: {
      fontSize: 2.6,
      subFontSize: 1.85,
      dotR: 0.95,
      activeDotR: 1.25,
      ringR: 2.0,
      hitR: 3.4,
      haloW: 0.65,
      items: {
        'cu-chi':    { lx: 528.0, ly: 804.6, anchor: 'end',   padX: 1.2, boxW: 11.5, boxH: 3.6 },
        'tan-binh':  { lx: 534.5, ly: 817.6, anchor: 'end',   padX: 1.2, boxW: 13.5, boxH: 3.6 },
        'sai-gon':   { lx: 566.5, ly: 812.6, anchor: 'start', padX: 1.2, boxW: 12.2, boxH: 3.6 },
        'ben-thanh': { lx: 537.5, ly: 828.6, anchor: 'end',   padX: 1.2, boxW: 16.0, boxH: 3.6 },
        'xom-chieu': { lx: 566.5, ly: 828.6, anchor: 'start', padX: 1.2, boxW: 16.0, boxH: 3.6 }
      },
      tunnelLabel: { lx: 536.0, ly: 794.6, anchor: 'end', text: 'An Nhơn Tây (Địa đạo)' }
    },
    focus: {
      fontSize: 1.32,
      subFontSize: 0.95,
      dotR: 0.42,
      activeDotR: 0.56,
      ringR: 0.92,
      hitR: 1.65,
      haloW: 0.3,
      items: {
        'cu-chi':    { lx: 543.5, ly: 806.2, anchor: 'start', padX: 0.5, boxW: 6.2, boxH: 1.9 },
        'tan-binh':  { lx: 543.0, ly: 817.2, anchor: 'end',   padX: 0.5, boxW: 7.4, boxH: 1.9 },
        'sai-gon':   { lx: 559.2, ly: 815.6, anchor: 'start', padX: 0.5, boxW: 6.6, boxH: 1.9 },
        'ben-thanh': { lx: 546.2, ly: 826.2, anchor: 'end',   padX: 0.5, boxW: 8.6, boxH: 1.9 },
        'xom-chieu': { lx: 559.2, ly: 825.8, anchor: 'start', padX: 0.5, boxW: 8.6, boxH: 1.9 }
      },
      tunnelLabel: { lx: 539.7, ly: 798.7, anchor: 'start', text: 'Địa đạo Củ Chi (Xã An Nhơn Tây)' }
    }
  };

  // Post-01/07/2025 editorial comparison metadata
  const TABLE_META = {
    'xom-chieu': {
      unit: 'Phường Xóm Chiếu',
      landmark: 'Bến Nhà Rồng (số 1 Nguyễn Tất Thành)',
      highlight: 'Khởi nguồn 5/6/1911 & triển lãm “Theo dấu chân Người”'
    },
    'tan-binh': {
      unit: 'Phường Tân Bình',
      landmark: 'THPT Nguyễn Chí Thanh (1A Nguyễn Hiến Lê)',
      highlight: 'Thư viện số, tranh vẽ, podcast & mô hình 3D học đường'
    },
    'sai-gon': {
      unit: 'Phường Sài Gòn',
      landmark: 'UBND TP • Nhà thờ Đức Bà • Tượng đài Bác • Nhà hát TP',
      highlight: 'Giao thoa kiến trúc di sản & nhịp sống xanh – văn minh'
    },
    'ben-thanh': {
      unit: 'Phường Bến Thành',
      landmark: 'Chợ Bến Thành • Metro số 1 • Dinh Độc Lập',
      highlight: 'Tháp đồng hồ trăm năm, di tích 30/4 & ga ngầm trung tâm'
    },
    'cu-chi': {
      unit: 'Xã Củ Chi & Xã An Nhơn Tây',
      landmark: 'Địa đạo Củ Chi & Đền Bến Dược (An Nhơn Tây)',
      highlight: 'Hành trình về nguồn & giáo dục truyền thống cách mạng'
    }
  };

  const ICON_3D = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;"><path d="M12 2L3 7v10l9 5 9-5V7l-9-5z"/><path d="M3 7l9 5 9-5"/><path d="M12 22V12"/></svg>`;

  function getModelLabel(modelKey) {
    const meta = window.CHAM_DATA && window.CHAM_DATA.site && window.CHAM_DATA.site.modelMeta;
    return (meta && meta[modelKey] && meta[modelKey].name) || modelKey || 'Mô hình 3D';
  }

  function renderMergerStripHTML() {
    const facts = (window.CHAM_DATA && window.CHAM_DATA.mapIntro && window.CHAM_DATA.mapIntro.mapMergerFacts) || [];
    if (!facts.length) return '';
    return `
      <div class="map-merger-strip" role="region" aria-label="Thông tin sáp nhập hành chính từ 01/07/2025">
        ${facts.map((f) => `
          <div class="map-merger-item">
            <span class="map-merger-label">${escapeHtml(f.label)}</span>
            <span class="map-merger-value">${escapeHtml(f.value)}</span>
            ${f.sub ? `<span class="map-merger-sub">${escapeHtml(f.sub)}</span>` : ''}
          </div>
        `).join('')}
      </div>
    `;
  }

  function buildPathsLayer(geo, mode) {
    const entries = Object.values(geo.paths || {});
    if (mode === 'vietnam') {
      const normalPaths = [];
      const hcmcPaths = [];
      for (const p of entries) {
        if (MERGED_HCMC_IDS.has(p.id)) {
          hcmcPaths.push(
            `<path d="${p.d}" id="vn-path-${p.id}" class="vn-vn-highlight vn-hcmc-clickable" data-zoom-hcmc="1" role="button" tabindex="0" aria-label="Phóng tới TP.HCM mở rộng" />`
          );
        } else {
          normalPaths.push(`<path d="${p.d}" id="vn-path-${p.id}" class="vn-province" />`);
        }
      }
      return normalPaths.join('') + hcmcPaths.join('');
    }

    // hcmc or focus modes: draw surrounding provinces softly, neighbors clearly, merged HCMC highlighted
    const bgPaths = [];
    const nbPaths = [];
    const hcmcCore = [];
    const hcmcMerged = [];
    const internalDashed = [];

    for (const p of entries) {
      if (p.id === 'VNSG') {
        hcmcCore.push(`<path d="${p.d}" id="vn-path-${p.id}" class="vn-hcmc-core" />`);
        internalDashed.push(`<path d="${p.d}" class="vn-hcmc-internal" />`);
      } else if (MERGED_HCMC_IDS.has(p.id)) {
        hcmcMerged.push(`<path d="${p.d}" id="vn-path-${p.id}" class="vn-hcmc-merged" />`);
        internalDashed.push(`<path d="${p.d}" class="vn-hcmc-internal" />`);
      } else if (NEIGHBOR_IDS.has(p.id)) {
        nbPaths.push(`<path d="${p.d}" id="vn-path-${p.id}" class="vn-neighbor" />`);
      } else {
        bgPaths.push(`<path d="${p.d}" id="vn-path-${p.id}" class="vn-province" />`);
      }
    }

    return bgPaths.join('') + nbPaths.join('') + hcmcMerged.join('') + hcmcCore.join('') + internalDashed.join('');
  }

  function buildLabelsAndPins(points, activeId, mode, geo, reducedMotion) {
    if (mode === 'vietnam') {
      const hn = (geo.centroids && geo.centroids['VNHN']) || { x: 495.3, y: 199.8 };
      return `
        <g aria-hidden="true">
          <text x="652" y="510" font-size="22" font-style="italic" class="vn-neighbor-label" text-anchor="middle" style="stroke-width:4px;">Biển Đông</text>

          <!-- Hà Nội (Lăng Bác) -->
          <line x1="${hn.x + 6}" y1="${hn.y}" x2="554" y2="${hn.y}" class="map-callout-line" />
          <circle cx="${hn.x}" cy="${hn.y}" r="8" class="map-pin-ring active" />
          <circle cx="${hn.x}" cy="${hn.y}" r="4.5" class="map-pin-dot active" />
          <text x="560" y="${hn.y + 6}" font-size="20" class="vn-region-label" style="stroke-width:4px;">Hà Nội</text>
          <text x="560" y="${hn.y + 26}" font-size="14.5" class="vn-neighbor-label" style="stroke-width:3px;">Lăng Chủ tịch HCM</text>

          <!-- TP.HCM mở rộng callout (placed cleanly in open SE sea inside viewBox 240..740) -->
          <line x1="576" y1="836" x2="612" y2="872" class="map-callout-line" />
          <circle cx="553" cy="820.6" r="10" class="map-pin-ring active" />
          <circle cx="553" cy="820.6" r="5" class="map-pin-dot active" />
          <text x="726" y="886" font-size="21" class="map-callout-label active" text-anchor="end" style="stroke-width:4px;" data-zoom-hcmc="1">TP.HCM mở rộng</text>
          <text x="726" y="907" font-size="14.5" class="vn-neighbor-label" text-anchor="end" style="stroke-width:3px;">Nhấn để phóng to</text>
        </g>
      `;
    }

    const cfg = CALLOUTS[mode] || CALLOUTS.hcmc;
    const cuChi = points.find((p) => p.id === 'cu-chi');
    const tunnel = cuChi && cuChi.tunnelCoords ? cuChi.tunnelCoords : { x: 538.0, y: 798.9 };

    // Contextual geographic labels for HCMC merged view
    const contextLabels = mode === 'hcmc'
      ? `
        <g aria-hidden="true">
          <text x="518.5" y="782" font-size="2.3" class="vn-neighbor-label" text-anchor="middle" style="stroke-width:0.55px;">Tây Ninh</text>
          <text x="593.5" y="784" font-size="2.3" class="vn-neighbor-label" text-anchor="middle" style="stroke-width:0.55px;">Đồng Nai</text>
          <text x="613.5" y="795" font-size="2.1" class="vn-neighbor-label" text-anchor="middle" style="stroke-width:0.55px;">Lâm Đồng</text>
          <text x="519.5" y="848.5" font-size="2.2" class="vn-neighbor-label" text-anchor="middle" style="stroke-width:0.55px;">Đồng Tháp</text>
          <text x="553.5" y="786.5" font-size="1.75" class="vn-region-label" text-anchor="middle" style="opacity:0.65;stroke-width:0.4px;">Bình Dương (cũ)</text>
          <text x="588.0" y="832.5" font-size="1.7" class="vn-region-label" text-anchor="middle" style="opacity:0.65;stroke-width:0.4px;">BR-VT (cũ)</text>
          <text x="577.5" y="855.5" font-size="2.2" font-style="italic" class="vn-neighbor-label" text-anchor="middle" style="stroke-width:0.5px;">Biển Đông</text>

          <!-- Subtle SE inset noting Đặc khu Côn Đảo -->
          <g class="map-inset-box" transform="translate(589.5, 845.5)">
            <rect x="0" y="0" width="30.5" height="12.5" rx="1.2" />
            <circle cx="4.5" cy="6.2" r="0.9" class="map-pin-dot" />
            <text x="7.5" y="5.4" font-size="2.0" font-weight="600">Đặc khu Côn Đảo</text>
            <text x="7.5" y="8.8" font-size="1.55" style="opacity:0.78;">Trực thuộc TP.HCM</text>
          </g>
        </g>
      `
      : `
        <g aria-hidden="true">
          <text x="528.0" y="828.5" font-size="1.15" font-style="italic" class="vn-neighbor-label" style="stroke-width:0.25px;">Tây Ninh</text>
          <text x="570.6" y="803.0" font-size="1.15" font-style="italic" class="vn-neighbor-label" text-anchor="end" style="stroke-width:0.25px;">Bình Dương (cũ)</text>
        </g>
      `;

    // Secondary subtle dot for Địa đạo Củ Chi (Xã An Nhơn Tây)
    const isCuChiActive = activeId === 'cu-chi';
    const tl = cfg.tunnelLabel;
    const tunnelMarker = cuChi ? `
      <g class="map-pin-sub" aria-hidden="true">
        <line x1="${tunnel.x}" y1="${tunnel.y}" x2="${tl.lx + (tl.anchor === 'end' ? 0.8 : -0.8)}" y2="${tl.ly - 0.2}" class="map-callout-line" style="stroke-dasharray:1.2 1;opacity:${isCuChiActive ? 0.9 : 0.55};" />
        <rect x="${tunnel.x - cfg.dotR * 0.65}" y="${tunnel.y - cfg.dotR * 0.65}" width="${cfg.dotR * 1.3}" height="${cfg.dotR * 1.3}" transform="rotate(45 ${tunnel.x} ${tunnel.y})" fill="${isCuChiActive ? '#9A2B22' : '#8A5F1F'}" stroke="#FBF8F1" stroke-width="${mode === 'hcmc' ? 0.25 : 0.12}" />
        <text x="${tl.lx}" y="${tl.ly}" text-anchor="${tl.anchor}" font-size="${cfg.subFontSize}" class="vn-neighbor-label" style="stroke-width:${cfg.haloW * 0.75}px;font-weight:${isCuChiActive ? 600 : 500};">${escapeHtml(tl.text)}</text>
      </g>
    ` : '';

    // Leader lines underneath dots/labels so dots always sit crisp on top
    const leaders = points.map((p) => {
      const c = p.svgCoords;
      if (!c) return '';
      const spec = cfg.items[p.id] || fallbackCallout(p, points.indexOf(p), cfg, mode);
      const isActive = p.id === activeId;
      const endX = spec.anchor === 'end' ? spec.lx + spec.padX * 0.55 : spec.lx - spec.padX * 0.55;
      return `<line x1="${c.x}" y1="${c.y}" x2="${endX}" y2="${spec.ly - cfg.fontSize * 0.28}" class="map-callout-line" style="opacity:${isActive ? 0.95 : 0.58};stroke:${isActive ? '#9A2B22' : ''};" />`;
    }).join('');

    // Render inactive pins first, active pin last so active dot/label sits on top
    const orderedPoints = [...points].sort((a, b) => (a.id === activeId ? 1 : b.id === activeId ? -1 : 0));

    const pinGroups = orderedPoints.map((p) => {
      const c = p.svgCoords;
      if (!c) return '';
      const spec = cfg.items[p.id] || fallbackCallout(p, points.indexOf(p), cfg, mode);
      const isActive = p.id === activeId;
      const safeName = escapeHtml(p.name);
      const boxX = spec.anchor === 'end' ? spec.lx - spec.boxW : spec.lx;
      const boxY = spec.ly - spec.boxH * 0.75;
      const pulseClass = isActive && !reducedMotion ? 'map-pin-ring active pin-ring-pulse' : (isActive ? 'map-pin-ring active' : 'map-pin-ring');

      return `
        <g class="map-pin ${isActive ? 'active' : ''}"
           data-tp-id="${escapeHtml(p.id)}"
           role="button"
           tabindex="0"
           aria-pressed="${isActive ? 'true' : 'false'}"
           aria-label="Điểm chạm ${safeName}">
          <circle cx="${c.x}" cy="${c.y}" r="${cfg.hitR}" fill="transparent" />
          <rect x="${boxX}" y="${boxY}" width="${spec.boxW}" height="${spec.boxH}" fill="transparent" />
          ${isActive ? `<circle class="${pulseClass}" cx="${c.x}" cy="${c.y}" r="${cfg.ringR}" />` : ''}
          <circle class="map-pin-dot ${isActive ? 'active' : ''}" cx="${c.x}" cy="${c.y}" r="${isActive ? cfg.activeDotR : cfg.dotR}" />
          <text x="${spec.lx}" y="${spec.ly}"
                text-anchor="${spec.anchor}"
                font-size="${cfg.fontSize}"
                class="map-callout-label ${isActive ? 'active' : ''}"
                style="stroke-width:${cfg.haloW}px;">${safeName}</text>
        </g>
      `;
    }).join('');

    return contextLabels + tunnelMarker + leaders + pinGroups;
  }

  function fallbackCallout(point, index, cfg, mode) {
    const c = point.svgCoords;
    const view = mode === 'focus' ? { left: 526, right: 572, top: 794, bottom: 832 } : { left: 510, right: 622, top: 764, bottom: 860 };
    const boxW = mode === 'focus' ? 7.5 : 13;
    const boxH = mode === 'focus' ? 1.9 : 3.6;
    const anchor = c.x < (view.left + view.right) / 2 ? 'start' : 'end';
    const lx = Math.max(view.left + boxW, Math.min(view.right - boxW, c.x + (anchor === 'start' ? 5 : -5)));
    const ly = Math.max(view.top + 3, Math.min(view.bottom - 2, c.y + 5 + (index % 3) * 2));
    return { lx, ly, anchor, padX: mode === 'focus' ? 0.5 : 1.2, boxW, boxH };
  }

  function renderMapSection(mountId, selectedId) {
    const root = document.getElementById(mountId);
    if (!root) return;

    const points = (window.CHAM_DATA && window.CHAM_DATA.touchpoints) || [];
    const geo = window.CHAM_VN_PATHS;
    if (!points.length) {
      root.innerHTML = '<p class="map-empty-state" role="status">Chưa có điểm chạm để hiển thị.</p>';
      return;
    }

    let activeId = points.find(p=>p.id===selectedId)?.id || points[0].id;
    let activeMode = 'hcmc';
    let activeTpTab = 'info'; // 'info' | 'model3d' | 'video'
    const reducedMotion = Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

    function getActive() {
      return points.find((p) => p.id === activeId) || points[0];
    }

    function getModeSpec() {
      return VIEW_MODES.find((m) => m.id === activeMode) || VIEW_MODES[0];
    }

    function safeExternalUrl(url) {
      if (!url || typeof url !== 'string') return '';
      const t = url.trim();
      return /^https?:\/\//i.test(t) ? t : '';
    }

    function selectTouchpoint(id, options) {
      if (!points.some((p) => p.id === id)) return;
      if (id !== activeId) activeTpTab = 'info';
      activeId = id;
      if (activeMode === 'vietnam') activeMode = 'hcmc';
      render();
      if (options && options.scrollToCard) {
        const card = root.querySelector('.touchpoint-detail-card');
        if (card) {
          card.scrollIntoView({
            behavior: reducedMotion ? 'auto' : 'smooth',
            block: 'nearest'
          });
        }
      }
      if (options && options.focusSelector) {
        const target = root.querySelector(options.focusSelector);
        if (target && typeof target.focus === 'function') {
          target.focus({ preventScroll: true });
        }
      }
    }

    function setMode(modeId) {
      if (!VIEW_MODES.some((m) => m.id === modeId)) return;
      activeMode = modeId;
      render();
    }

    function jumpTo3D(modelKey) {
      const viewerEl = document.getElementById('map-3d-preview-wrap');
      if (!viewerEl) return;
      viewerEl.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'center'
      });
      document.getElementById('map-3d-tabs')?.dispatchEvent(new CustomEvent('select-model',{detail:modelKey}));
    }

    function render() {
      const active = getActive();
      const modeSpec = getModeSpec();
      const models = window.CHAM_DATA && window.CHAM_DATA.site && window.CHAM_DATA.site.modelMeta;
      const modelMeta = models && models[active.modelKey] || null;
      const wardUrl = safeExternalUrl(active.wardSiteUrl);
      const videoEmbed = window.Cham && typeof window.Cham.embed === 'function' ? window.Cham.embed(active.videoUrl || '') : '';
      const svgHTML = geo
        ? `
          <svg class="vn-geo-svg mode-${escapeHtml(activeMode)}" data-mode="${escapeHtml(activeMode)}" viewBox="${escapeHtml(modeSpec.viewBox)}" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="${escapeHtml(modeSpec.aria)}">
            ${buildPathsLayer(geo, activeMode)}
            ${buildLabelsAndPins(points, activeId, activeMode, geo, reducedMotion)}
          </svg>
        `
        : `<div style="padding:36px 20px;text-align:center;color:var(--ink-muted);">Chưa tải được dữ liệu bản đồ vector <code>vn-map-paths.js</code>.</div>`;

      const layerContentHTML = activeTpTab === 'model3d'
        ? `
          <div class="tp-layer-panel">
            ${active.imgSrc ? `
              <div class="tp-photo-banner">
                <img src="${escapeHtml(active.imgSrc)}" alt="Mô hình ${escapeHtml(getModelLabel(active.modelKey))}" loading="lazy" />
              </div>
            ` : ''}
            <p class="tp-layer-kicker">Bản quét 3D từ mô hình thủ công của học sinh THPT Nguyễn Chí Thanh</p>
            <h4 class="tp-layer-title">${escapeHtml(modelMeta ? modelMeta.name : getModelLabel(active.modelKey))}</h4>
            <p style="margin-bottom:14px;color:var(--ink-secondary);line-height:1.65;">${escapeHtml(modelMeta ? modelMeta.desc : active.highlight)}</p>
            <button type="button" class="btn btn-bronze" data-jump-3d="${escapeHtml(active.modelKey)}" style="min-height:44px;display:inline-flex;align-items:center;gap:8px;">
              ${ICON_3D}
              <span>Mở mô hình 3D tương tác</span>
            </button>
          </div>
        `
        : activeTpTab === 'video'
          ? `
            <div class="tp-layer-panel">
              <p class="tp-layer-kicker">Hậu trường chế tác mô hình &amp; quét 3D</p>
              <h4 class="tp-layer-title">Video hậu trường – ${escapeHtml(active.name)}</h4>
              <p style="margin-bottom:16px;color:var(--ink-secondary);line-height:1.65;">${escapeHtml(active.videoNote || 'Hành trình học sinh Trường THPT Nguyễn Chí Thanh tạo dựng mô hình thủ công, ghi hình và số hóa 3D đưa lên không gian văn hóa CHẠM.')}</p>
              ${videoEmbed ? `<div class="tp-video-frame"><iframe src="${escapeHtml(videoEmbed)}" title="Video hậu trường – ${escapeHtml(active.name)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen style="display:block;width:100%;aspect-ratio:16/9;border:0;border-radius:12px;"></iframe></div>` : '<p class="tp-video-empty" role="status">Video hậu trường chưa được bổ sung.</p>'}
            </div>
          `
          : `
            <div class="tp-layer-panel">
              ${active.mergerNote ? `
                <div class="tp-merger-note">
                  <strong>Địa giới mới (từ 01/07/2025):</strong> ${escapeHtml(active.mergerNote)}
                </div>
              ` : ''}
              ${active.imgSrc ? `
                <div class="tp-photo-banner">
                  <img src="${escapeHtml(active.imgSrc)}" alt="${escapeHtml(active.name)}" loading="lazy" />
                </div>
              ` : Reading.placeholder()}
              <p style="margin-bottom:18px;color:var(--ink-secondary);line-height:1.65;">${escapeHtml(active.summary)}</p>
              <div class="tp-knowledge-list quote-list" style="margin-bottom:18px;">
                ${(active.knowledge || []).map((item) => `
                  <div class="quote-item">
                    <p style="font-size:0.9rem;color:var(--ink-primary);margin:0;">${escapeHtml(item)}</p>
                  </div>
                `).join('')}
              </div>
            </div>
          `;

      const wardBtnHTML = active.hasWardSite || wardUrl
        ? (wardUrl
          ? `<a href="${escapeHtml(wardUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-bronze tp-ward-btn"><span>Trang web riêng phường ${escapeHtml(active.name)}</span><span aria-hidden="true">→</span></a>`
          : `<button type="button" class="btn btn-outline-bronze tp-ward-btn" id="map-ward-site-btn" data-ward-name="${escapeHtml(active.name)}"><span>Trang web riêng phường ${escapeHtml(active.name)}</span></button>`)
        : '';

      root.innerHTML = `
        ${renderMergerStripHTML()}

        <div class="map-layout">
          <div class="map-board">
            <div class="map-mode-tabs" role="tablist" aria-label="Chọn góc nhìn bản đồ">
              ${VIEW_MODES.map((m) => `
                <button type="button"
                        class="map-mode-btn ${m.id === activeMode ? 'active' : ''}"
                        data-map-mode="${escapeHtml(m.id)}"
                        role="tab"
                        title="${escapeHtml(m.title || m.label)}"
                        aria-selected="${m.id === activeMode ? 'true' : 'false'}">
                  ${escapeHtml(m.label)}
                </button>
              `).join('')}
            </div>

            <div class="map-svg-wrap">
              ${svgHTML}
            </div>

            <div class="map-attribution">
              <span>Nền địa lý: Simplemaps (<code>vn.svg</code>) • Hiển thị địa giới hợp nhất từ 01/07/2025</span>
              <span>${activeMode === 'vietnam' ? 'Nhấn vùng TP.HCM đỏ để phóng to' : 'Chạm ghim hoặc tên phường/xã để xem tư liệu'}</span>
            </div>
          </div>

          <div class="touchpoint-detail-card">
            <div class="touchpoint-pills" role="group" aria-label="Chọn điểm chạm">
              ${points.map((p) => `
                <button type="button"
                        class="tp-pill ${p.id === activeId ? 'active' : ''}"
                        data-tp-id="${escapeHtml(p.id)}"
                        aria-pressed="${p.id === activeId ? 'true' : 'false'}">
                  ${escapeHtml(p.name)}
                </button>
              `).join('')}
            </div>

            <p style="font-size:0.8rem;color:var(--vermilion);font-weight:500;margin:0 0 4px;">${escapeHtml(active.badge)}</p>
            <h3 style="font-family:var(--font-display);font-size:1.68rem;font-weight:500;color:var(--ink-primary);margin-bottom:4px;line-height:1.18;">
              ${escapeHtml(active.id === 'cu-chi' ? 'Vùng Củ Chi & An Nhơn Tây' : 'Phường ' + active.name)}
            </h3>
            <p style="font-size:0.86rem;color:var(--ink-muted);margin-bottom:14px;">
              ${escapeHtml(active.district)}
            </p>

            <div class="tp-layer-tabs" role="tablist" aria-label="Chọn lớp thông tin điểm chạm">
              <button type="button" class="tp-layer-tab ${activeTpTab === 'info' ? 'active' : ''}" data-tp-tab="info" role="tab" aria-selected="${activeTpTab === 'info' ? 'true' : 'false'}">Hình ảnh &amp; Tư liệu</button>
              <button type="button" class="tp-layer-tab ${activeTpTab === 'model3d' ? 'active' : ''}" data-tp-tab="model3d" role="tab" aria-selected="${activeTpTab === 'model3d' ? 'true' : 'false'}">Xoay 3D</button>
              <button type="button" class="tp-layer-tab ${activeTpTab === 'video' ? 'active' : ''}" data-tp-tab="video" role="tab" aria-selected="${activeTpTab === 'video' ? 'true' : 'false'}">Video hậu trường</button>
            </div>

            ${layerContentHTML}

            <div class="tp-actions-row">
              <button type="button"
                      class="btn btn-bronze"
                      id="map-open-3d-btn"
                      data-model="${escapeHtml(active.modelKey)}"
                      style="min-height:44px;display:inline-flex;align-items:center;gap:8px;">
                ${ICON_3D}
                <span>Xem mô hình 3D gắn với ${escapeHtml(active.name)}</span>
              </button>
              ${wardBtnHTML}
            </div>
            <p id="map-ward-notice" class="tp-ward-notice" role="status" aria-live="polite" hidden></p>
          </div>
        </div>

        <section class="map-table-section" aria-labelledby="map-compare-heading">
          <div style="margin-bottom:18px;">
            <h3 id="map-compare-heading" style="font-family:var(--font-display);font-size:1.58rem;font-weight:500;color:var(--ink-primary);margin:0 0 4px;">
              Đối chiếu 5 điểm chạm Thành phố Bác (từ 01/07/2025)
            </h3>
            <p style="font-size:0.9rem;color:var(--ink-muted);margin:0;">
              Chọn một dòng để chuyển nhanh đến thông tin chi tiết và ghim tương ứng trên bản đồ.
            </p>
          </div>
          <div class="editorial-table-wrap">
            <table class="editorial-table">
              <thead>
                <tr>
                  <th scope="col">Đơn vị hành chính mới</th>
                  <th scope="col">Di tích tiêu biểu</th>
                  <th scope="col">Dấu ấn</th>
                  <th scope="col">Điểm nhấn văn hóa</th>
                  <th scope="col">Mô hình 3D</th>
                </tr>
              </thead>
              <tbody>
                ${points.map((p) => {
                  const isActive = p.id === activeId;
                  const meta = TABLE_META[p.id] || {
                    unit: p.name,
                    landmark: p.landmark || p.district,
                    highlight: p.summary
                  };
                  return `
                    <tr class="editorial-table-row ${isActive ? 'is-active' : ''}"
                        data-tp-row-id="${escapeHtml(p.id)}"
                        role="button"
                        tabindex="0"
                        aria-pressed="${isActive ? 'true' : 'false'}"
                        aria-label="Chọn điểm chạm ${escapeHtml(p.name)}"
                        style="cursor:pointer;">
                      <td data-label="Đơn vị mới"><strong>${escapeHtml(meta.unit)}</strong></td>
                      <td data-label="Di tích tiêu biểu">${escapeHtml(meta.landmark)}</td>
                      <td data-label="Dấu ấn">${escapeHtml(p.badge)}</td>
                      <td data-label="Điểm nhấn văn hóa">${escapeHtml(meta.highlight)}</td>
                      <td data-label="Mô hình 3D">${escapeHtml(getModelLabel(p.modelKey))}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </section>
      `;

      // Bind mode tabs
      root.querySelectorAll('[data-map-mode]').forEach((btn) => {
        btn.addEventListener('click', () => setMode(btn.getAttribute('data-map-mode')));
      });

      // Bind 3-layer touchpoint tabs
      root.querySelectorAll('[data-tp-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextTab = btn.getAttribute('data-tp-tab');
          if (nextTab && nextTab !== activeTpTab) {
            activeTpTab = nextTab;
            render();
          }
        });
      });

      // Bind click-to-zoom on Vietnam overview TP.HCM highlight
      root.querySelectorAll('[data-zoom-hcmc]').forEach((el) => {
        el.addEventListener('click', () => setMode('hcmc'));
        if (el.getAttribute('role') === 'button') {
          el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setMode('hcmc');
            }
          });
        }
      });

      // Bind map pins & pill switcher
      root.querySelectorAll('[data-tp-id]').forEach((el) => {
        const id = el.getAttribute('data-tp-id');
        const isPin = el.tagName.toLowerCase() === 'g';
        const selector = isPin ? `g[data-tp-id="${id}"]` : `button[data-tp-id="${id}"]`;

        el.addEventListener('click', () => selectTouchpoint(id));
        if (isPin) {
          el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              selectTouchpoint(id, { focusSelector: selector });
            }
          });
        }
      });

      // Bind comparison table rows
      root.querySelectorAll('[data-tp-row-id]').forEach((row) => {
        const id = row.getAttribute('data-tp-row-id');
        const activateRow = (fromKeyboard) => {
          selectTouchpoint(id, {
            scrollToCard: true,
            focusSelector: fromKeyboard ? `tr[data-tp-row-id="${id}"]` : undefined
          });
        };
        row.addEventListener('click', () => activateRow(false));
        row.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            activateRow(true);
          }
        });
      });

      // Bind 3D jump buttons
      const btn3d = root.querySelector('#map-open-3d-btn');
      if (btn3d) btn3d.addEventListener('click', () => jumpTo3D(btn3d.getAttribute('data-model')));
      root.querySelectorAll('[data-jump-3d]').forEach((el) => {
        el.addEventListener('click', () => jumpTo3D(el.getAttribute('data-jump-3d')));
      });

      // Bind placeholder ward site button notice (until Zalo links arrive)
      const wardBtn = root.querySelector('#map-ward-site-btn');
      if (wardBtn) {
        wardBtn.addEventListener('click', () => {
          const wardName = wardBtn.getAttribute('data-ward-name') || active.name;
          const notice = root.querySelector('#map-ward-notice');
          if (notice) {
            notice.textContent = `Trang web riêng phường ${wardName} đang chờ cập nhật đường dẫn chính thức từ nhóm học sinh.`;
            notice.hidden = false;
          }
        });
      }
    }

    render();
  }

  return { renderMapSection, CALLOUTS, VIEW_MODES };
})();
