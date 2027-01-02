/* ==========================================================================
   CHẠM - Interactive 3D WebGL Models (Three.js)
   Models: Bến Nhà Rồng, Nhà thờ Đức Bà, UBND Thành phố, Đền Bến Dược,
           Dinh Độc Lập, Lăng Bác, Chợ Bến Thành
   ========================================================================== */

window.CHAM_3D = (function () {
  const metadata = () => window.CHAM_DATA.site.modelMeta;

  const DEFAULT_ROT_Y = 0.42;
  const DEFAULT_ROT_X = 0.1;
  const MIN_ROT_X = -0.32;
  const MAX_ROT_X = 0.68;
  const MIN_ZOOM = 0.68;
  const MAX_ZOOM = 1.55;
  const BASE_CAM = { x: 6.4, y: 4.2, z: 7.4 };
  const LOOK_AT_Y = 1.15;

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getFallbackSVG() {
    return `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="margin-bottom:10px;opacity:0.9;"><path d="M3 21h18"/><path d="M5 21V9"/><path d="M9 21V9"/><path d="M15 21V9"/><path d="M19 21V9"/><path d="M2 9l10-6 10 6"/><path d="M4 9h16"/></svg>`;
  }

  function isTouchFirstDevice() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return Boolean(coarse || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024) || window.innerWidth < 768);
  }

  function getTargetPixelRatio() {
    return Math.min(window.devicePixelRatio || 1, isTouchFirstDevice() ? 1.5 : 2);
  }

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function disposeGroup(group) {
    if (!group) return;
    const geometries = new Set();
    const materials = new Set();
    group.traverse((obj) => {
      if (obj.geometry) geometries.add(obj.geometry);
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => materials.add(m));
        else materials.add(obj.material);
      }
    });
    geometries.forEach((g) => g.dispose());
    const textures=new Set();
    materials.forEach(m=>{
      for(const v of Object.values(m)) if(v?.isTexture)textures.add(v);
      m.dispose();
    });
    textures.forEach(t=>{t.dispose();t.image?.close?.();});
  }

  /* ------------------------------------------------------------------------
     Bến Nhà Rồng (1863) — 2-story colonial-Asian house with double-eaved
     terracotta roof, arched veranda colonnade, gold twin dragons & pier
     ------------------------------------------------------------------------ */
  function createBenNhaRong(THREE) {
    const group = new THREE.Group();

    const matWater = new THREE.MeshStandardMaterial({
      color: 0x6c93a0,
      roughness: 0.28,
      metalness: 0.22
    });
    const matWaterRim = new THREE.MeshStandardMaterial({
      color: 0x8cb3bf,
      roughness: 0.4,
      metalness: 0.1
    });
    const matPier = new THREE.MeshStandardMaterial({ color: 0xb9a88e, roughness: 0.86 });
    const matStoneDark = new THREE.MeshStandardMaterial({ color: 0x7e7262, roughness: 0.82 });
    const matWall = new THREE.MeshStandardMaterial({ color: 0xf3e4c3, roughness: 0.72 });
    const matTrim = new THREE.MeshStandardMaterial({ color: 0xc29342, roughness: 0.48, metalness: 0.22 });
    const matWindow = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.42, metalness: 0.15 });
    const matRoof = new THREE.MeshStandardMaterial({ color: 0x8e2a20, roughness: 0.62 });
    const matRoofDark = new THREE.MeshStandardMaterial({ color: 0x6d1f18, roughness: 0.66 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.28, metalness: 0.72 });

    // Calm river water base
    const water = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.22, 8.6), matWater);
    water.position.y = -0.64;
    group.add(water);

    // Subtle reflective quay water stripe
    const shimmer = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.04, 0.26), matWaterRim);
    shimmer.position.set(0, -0.52, 3.1);
    group.add(shimmer);

    // Stone pier quay platform
    const pier = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.56, 5.4), matPier);
    pier.position.set(0, -0.26, -0.25);
    group.add(pier);

    const pierCoping = new THREE.Mesh(new THREE.BoxGeometry(7.96, 0.1, 5.56), matStoneDark);
    pierCoping.position.set(0, 0.02, -0.25);
    group.add(pierCoping);

    // Stepped ceremonial entrance
    for (let i = 0; i < 4; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.9 - i * 0.18, 0.1, 0.34), matTrim);
      step.position.set(0, 0.08 + i * 0.085, 2.38 - i * 0.2);
      group.add(step);
    }

    // Quay mooring bollards
    [-3.45, -2.1, 2.1, 3.45].forEach((bx) => {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.28, 10), matStoneDark);
      bollard.position.set(bx, 0.2, 2.3);
      group.add(bollard);
    });

    // Recessed core 2-story building body
    const core = new THREE.Mesh(new THREE.BoxGeometry(5.1, 2.15, 2.7), matWall);
    core.position.set(0, 1.28, -0.3);
    group.add(core);

    // Front & back veranda floor plinths + colonnade pillars + arch hints
    [-1, 1].forEach((side) => {
      const zCol = -0.3 + side * 1.62;
      const zWin = -0.3 + side * 1.36;

      // Arched bays & pillars
      for (let i = 0; i < 5; i++) {
        const xLeft = -2.35 + i * 0.94;
        const xMid = xLeft + 0.47;

        // Ground & upper dark shuttered windows
        const winG = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.06), matWindow);
        winG.position.set(xMid, 0.72, zWin);
        group.add(winG);

        const winU = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.68, 0.06), matWindow);
        winU.position.set(xMid, 1.76, zWin);
        group.add(winU);

        // Arch lintel over each bay (ground & upper)
        const archG = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.055, 8, 14, Math.PI), matTrim);
        archG.position.set(xMid, 0.92, zCol);
        group.add(archG);

        const archU = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.055, 8, 14, Math.PI), matTrim);
        archU.position.set(xMid, 1.94, zCol);
        group.add(archU);
      }

      // Square colonnade pilasters + bases
      for (let i = 0; i < 6; i++) {
        const px = -2.35 + i * 0.94;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.15, 0.16), matWall);
        pillar.position.set(px, 1.28, zCol);
        group.add(pillar);

        const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.22), matTrim);
        base.position.set(px, 0.24, zCol);
        group.add(base);
      }

      // Upper veranda balustrade rail
      const rail = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.07, 0.1), matTrim);
      rail.position.set(0, 1.56, zCol);
      group.add(rail);
    });

    // Lower double-eaved wrap-around veranda roof skirt
    const lowerEave = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.16, 4.15), matRoofDark);
    lowerEave.position.set(0, 1.32, -0.3);
    group.add(lowerEave);

    const midCornice = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.11, 3.65), matTrim);
    midCornice.position.set(0, 1.24, -0.3);
    group.add(midCornice);

    // Upper cornice under main roof
    const upperCornice = new THREE.Mesh(new THREE.BoxGeometry(5.75, 0.14, 3.8), matTrim);
    upperCornice.position.set(0, 2.38, -0.3);
    group.add(upperCornice);

    // Upper double-eaved pitched terracotta roof
    const mainRoofLower = new THREE.Mesh(new THREE.ConeGeometry(4.25, 0.72, 4), matRoofDark);
    mainRoofLower.geometry.rotateY(Math.PI / 4);
    mainRoofLower.scale.set(1.22, 1, 0.78);
    mainRoofLower.position.set(0, 2.74, -0.3);
    group.add(mainRoofLower);

    const mainRoofUpper = new THREE.Mesh(new THREE.ConeGeometry(3.5, 1.08, 4), matRoof);
    mainRoofUpper.geometry.rotateY(Math.PI / 4);
    mainRoofUpper.scale.set(1.22, 1, 0.78);
    mainRoofUpper.position.set(0, 3.16, -0.3);
    group.add(mainRoofUpper);

    // Roof ridge beam + upturned bronze finials
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 0.18), matGold);
    ridge.position.set(0, 3.64, -0.3);
    group.add(ridge);

    [-1.4, 1.4].forEach((rx) => {
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 6), matGold);
      finial.position.set(rx, 3.74, -0.3);
      finial.rotation.z = rx < 0 ? 0.35 : -0.35;
      group.add(finial);
    });

    // Twin dragons facing the central pearl
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), matGold);
    pearl.position.set(0, 3.92, -0.3);
    group.add(pearl);

    const pearlBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.12, 10), matGold);
    pearlBase.position.set(0, 3.76, -0.3);
    group.add(pearlBase);

    [-1, 1].forEach((dir) => {
      const dragonBody = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.068, 8, 18, Math.PI * 1.18),
        matGold
      );
      dragonBody.position.set(dir * 0.68, 3.84, -0.3);
      dragonBody.rotation.z = dir === -1 ? 0.32 : Math.PI - 0.32;
      group.add(dragonBody);

      const dragonHead = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), matGold);
      dragonHead.position.set(dir * 0.36, 3.94, -0.3);
      group.add(dragonHead);
    });

    return group;
  }

  /* ------------------------------------------------------------------------
     Lăng Chủ tịch Hồ Chí Minh — Stepped granite podium, symmetric colonnade,
     deep crimson frieze with bronze-gold plaque, lawns & flag mast
     ------------------------------------------------------------------------ */
  function createLangBac(THREE) {
    const group = new THREE.Group();

    const matPlaza = new THREE.MeshStandardMaterial({ color: 0xb7aa98, roughness: 0.84 });
    const matLawn = new THREE.MeshStandardMaterial({ color: 0x4f6d48, roughness: 0.92 });
    const matHedge = new THREE.MeshStandardMaterial({ color: 0x3b5636, roughness: 0.9 });
    const matGranite = new THREE.MeshStandardMaterial({ color: 0x776e64, roughness: 0.66 });
    const matMarble = new THREE.MeshStandardMaterial({ color: 0xded2be, roughness: 0.5 });
    const matCrimson = new THREE.MeshStandardMaterial({ color: 0x781915, roughness: 0.52 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.28, metalness: 0.72 });
    const matFlag = new THREE.MeshStandardMaterial({ color: 0x9e1f1a, roughness: 0.65, side: THREE.DoubleSide });

    // Ba Đình plaza stone base
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.24, 8.8), matPlaza);
    plaza.position.y = -0.58;
    group.add(plaza);

    // Manicured side lawns with stone curbing & trimmed hedges
    [-4.1, 4.1].forEach((x) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.08, 7.6), matMarble);
      curb.position.set(x, -0.44, 0);
      group.add(curb);

      const lawn = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.12, 7.36), matLawn);
      lawn.position.set(x, -0.4, 0);
      group.add(lawn);

      const hedge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 6.4), matHedge);
      hedge.position.set(x + (x < 0 ? -0.78 : 0.78), -0.22, -0.1);
      group.add(hedge);
    });

    // Grand stepped granite podium (3 broad tiers)
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.28, 5.2), matMarble);
    tier1.position.y = -0.32;
    group.add(tier1);

    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 4.5), matGranite);
    tier2.position.y = -0.04;
    group.add(tier2);

    const tier3 = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.28, 3.9), matMarble);
    tier3.position.y = 0.24;
    group.add(tier3);

    // Front ceremonial stairs
    for (let i = 0; i < 4; i++) {
      const stair = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.09, 0.28), matGranite);
      stair.position.set(0, -0.38 + i * 0.15, 2.75 - i * 0.22);
      group.add(stair);
    }

    // Inner sanctuary chamber
    const core = new THREE.Mesh(new THREE.BoxGeometry(3.35, 1.9, 2.55), matGranite);
    core.position.y = 1.32;
    group.add(core);

    // Recessed bronze doorway portal
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.08), matCrimson);
    door.position.set(0, 1.02, 1.29);
    group.add(door);

    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.4, 0.06), matGold);
    doorFrame.position.set(0, 1.04, 1.27);
    group.add(doorFrame);

    // Symmetric colonnade around all 4 sides
    const colXs = [-1.95, -1.17, -0.39, 0.39, 1.17, 1.95];
    colXs.forEach((x) => {
      [-1.55, 1.55].forEach((z) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.92, 0.22), matMarble);
        col.position.set(x, 1.32, z);
        group.add(col);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.09, 0.29), matGranite);
        cap.position.set(x, 2.26, z);
        group.add(cap);
      });
    });

    [-0.78, 0, 0.78].forEach((z) => {
      [-1.95, 1.95].forEach((x) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.92, 0.22), matMarble);
        col.position.set(x, 1.32, z);
        group.add(col);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.09, 0.29), matGranite);
        cap.position.set(x, 2.26, z);
        group.add(cap);
      });
    });

    // Deep crimson frieze + raised bronze-gold plaque
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.38, 3.62), matCrimson);
    frieze.position.y = 2.48;
    group.add(frieze);

    const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.2, 0.06), matGold);
    plaqueFrame.position.set(0, 2.48, 1.83);
    group.add(plaqueFrame);

    const plaqueInner = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.13, 0.07), matCrimson);
    plaqueInner.position.set(0, 2.48, 1.835);
    group.add(plaqueInner);

    // Lettering bars suggesting raised inscription
    for (let i = -3; i <= 3; i++) {
      const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.08), matGold);
      glyph.position.set(i * 0.31, 2.48, 1.845);
      group.add(glyph);
    }

    // Tiered granite roof coping
    const roof1 = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.24, 4.15), matGranite);
    roof1.position.y = 2.78;
    group.add(roof1);

    const roof2 = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.22, 3.45), matMarble);
    roof2.position.y = 3.0;
    group.add(roof2);

    const roof3 = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.2, 2.75), matGranite);
    roof3.position.y = 3.2;
    group.add(roof3);

    // Subtle red flag mast on front-right lawn edge
    const mastX = 3.55;
    const mastZ = 2.75;
    const mastBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.28, 12), matMarble);
    mastBase.position.set(mastX, -0.32, mastZ);
    group.add(mastBase);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 4.15, 10), matMarble);
    mast.position.set(mastX, 1.85, mastZ);
    group.add(mast);

    const mastBall = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), matGold);
    mastBall.position.set(mastX, 3.96, mastZ);
    group.add(mastBall);

    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.62), matFlag);
    flag.position.set(mastX + 0.49, 3.56, mastZ);
    group.add(flag);

    const star = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.015, 5), matGold);
    star.rotation.x = Math.PI / 2;
    star.position.set(mastX + 0.49, 3.56, mastZ + 0.008);
    group.add(star);

    return group;
  }

  /* ------------------------------------------------------------------------
     Chợ Bến Thành — Cruciform four-wing hall, terracotta roofs, taller South
     Gate clocktower with dark dial & gold hands, matte bronze/sage plaza ring
     ------------------------------------------------------------------------ */
  function createBenThanh(THREE) {
    const group = new THREE.Group();

    const matPlaza = new THREE.MeshStandardMaterial({ color: 0xe2d5be, roughness: 0.85 });
    const matSageRing = new THREE.MeshStandardMaterial({ color: 0x6f8472, roughness: 0.78 });
    const matBronzeRing = new THREE.MeshStandardMaterial({ color: 0x9b7231, roughness: 0.46, metalness: 0.48 });
    const matWall = new THREE.MeshStandardMaterial({ color: 0xf4e5c3, roughness: 0.68 });
    const matTrim = new THREE.MeshStandardMaterial({ color: 0xc29342, roughness: 0.48, metalness: 0.2 });
    const matRoof = new THREE.MeshStandardMaterial({ color: 0x993224, roughness: 0.64 });
    const matRoofDark = new THREE.MeshStandardMaterial({ color: 0x74241a, roughness: 0.68 });
    const matDial = new THREE.MeshStandardMaterial({ color: 0x26211c, roughness: 0.45 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.28, metalness: 0.72 });
    const matDoor = new THREE.MeshStandardMaterial({ color: 0x453122, roughness: 0.7 });

    // Circular heritage plaza plinth
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(4.85, 5.05, 0.28, 48), matPlaza);
    plaza.position.y = -0.42;
    group.add(plaza);

    // Subtle matte sage outer band + bronze heritage ring (no neon glow)
    const sageRing = new THREE.Mesh(new THREE.TorusGeometry(4.52, 0.085, 10, 64), matSageRing);
    sageRing.rotation.x = Math.PI / 2;
    sageRing.position.y = -0.26;
    group.add(sageRing);

    const bronzeRing = new THREE.Mesh(new THREE.TorusGeometry(4.12, 0.055, 10, 64), matBronzeRing);
    bronzeRing.rotation.x = Math.PI / 2;
    bronzeRing.position.y = -0.25;
    group.add(bronzeRing);

    // Four-wing cruciform market hall (E-W hall + N-S cross wing)
    const hallEW = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.32, 2.55), matWall);
    hallEW.position.set(0, 0.36, -0.35);
    group.add(hallEW);

    const hallNS = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.36, 4.35), matWall);
    hallNS.position.set(0, 0.38, -0.35);
    group.add(hallNS);

    // Side wing cornice bands
    const corniceEW = new THREE.Mesh(new THREE.BoxGeometry(5.96, 0.1, 2.7), matTrim);
    corniceEW.position.set(0, 1.02, -0.35);
    group.add(corniceEW);

    const corniceNS = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 4.5), matTrim);
    corniceNS.position.set(0, 1.04, -0.35);
    group.add(corniceNS);

    // Side arched entrance recesses (East, West, North)
    [-2.92, 2.92].forEach((x) => {
      const gate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 1.0), matDoor);
      gate.position.set(x, 0.14, -0.35);
      group.add(gate);
    });

    const northGate = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.78, 0.1), matDoor);
    northGate.position.set(0, 0.14, -2.53);
    group.add(northGate);

    // Terracotta roofs over the four wings
    const roofEW = new THREE.Mesh(new THREE.ConeGeometry(3.4, 0.86, 4), matRoof);
    roofEW.geometry.rotateY(Math.PI / 4);
    roofEW.scale.set(1.28, 1, 0.58);
    roofEW.position.set(0, 1.48, -0.35);
    group.add(roofEW);

    const roofNS = new THREE.Mesh(new THREE.ConeGeometry(2.6, 0.86, 4), matRoofDark);
    roofNS.geometry.rotateY(Math.PI / 4);
    roofNS.scale.set(0.76, 1, 1.24);
    roofNS.position.set(0, 1.49, -0.35);
    group.add(roofNS);

    // Central louvered lantern dome cap
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.42, 1.45), matWall);
    lantern.position.set(0, 1.88, -0.35);
    group.add(lantern);

    const lanternRoof = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.56, 4), matRoof);
    lanternRoof.rotation.y = Math.PI / 4;
    lanternRoof.position.set(0, 2.36, -0.35);
    group.add(lanternRoof);

    // Iconic South Gate Clocktower
    const towerZ = 1.98;
    const towerLower = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.45, 1.15), matWall);
    towerLower.position.set(0, 0.42, towerZ);
    group.add(towerLower);

    const southArch = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.12), matDoor);
    southArch.position.set(0, 0.18, towerZ + 0.54);
    group.add(southArch);

    const towerBand1 = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 1.3), matTrim);
    towerBand1.position.set(0, 1.16, towerZ);
    group.add(towerBand1);

    const towerUpper = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.05, 1.12), matWall);
    towerUpper.position.set(0, 2.22, towerZ);
    group.add(towerUpper);

    const towerBand2 = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.13, 1.3), matTrim);
    towerBand2.position.set(0, 3.24, towerZ);
    group.add(towerBand2);

    const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(1.02, 1.05, 4), matRoof);
    towerRoof.rotation.y = Math.PI / 4;
    towerRoof.position.set(0, 3.82, towerZ);
    group.add(towerRoof);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.42, 8), matGold);
    spire.position.set(0, 4.46, towerZ);
    group.add(spire);

    // Dark clock dial with bronze bezel and gold hands
    const clockZ = towerZ + 0.58;
    const clockY = 2.42;

    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 10, 28), matGold);
    bezel.position.set(0, clockY, clockZ);
    group.add(bezel);

    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 28), matDial);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, clockY, clockZ - 0.015);
    group.add(dial);

    // Subtle hour ticks (12, 3, 6, 9)
    [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((angle) => {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.03), matGold);
      tick.position.set(
        Math.sin(angle) * 0.25,
        clockY + Math.cos(angle) * 0.25,
        clockZ + 0.015
      );
      tick.rotation.z = -angle;
      group.add(tick);
    });

    // Hour & minute gold hands (~10:10 iconic watchmaker pose)
    const handHour = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.03), matGold);
    handHour.position.set(-0.05, clockY + 0.04, clockZ + 0.025);
    handHour.rotation.z = 0.9;
    group.add(handHour);

    const handMin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.22, 0.03), matGold);
    handMin.position.set(0.06, clockY + 0.07, clockZ + 0.03);
    handMin.rotation.z = -0.68;
    group.add(handMin);

    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), matGold);
    pin.position.set(0, clockY, clockZ + 0.035);
    group.add(pin);

    return group;
  }

  /* ------------------------------------------------------------------------
     Nhà thờ Đức Bà — Marseille red-brick basilica, twin bell towers with
     tall dark spires & bronze crosses, rose window, arched portals & square
     ------------------------------------------------------------------------ */
  function createNhaThoDucBa(THREE) {
    const group = new THREE.Group();

    const matPlaza = new THREE.MeshStandardMaterial({ color: 0xc8baa4, roughness: 0.86 });
    const matLawn = new THREE.MeshStandardMaterial({ color: 0x4d6b46, roughness: 0.92 });
    const matBrick = new THREE.MeshStandardMaterial({ color: 0xa1442c, roughness: 0.72 });
    const matBrickDark = new THREE.MeshStandardMaterial({ color: 0x7d321f, roughness: 0.76 });
    const matStone = new THREE.MeshStandardMaterial({ color: 0xe6d6bc, roughness: 0.62 });
    const matSpire = new THREE.MeshStandardMaterial({ color: 0x3b3835, roughness: 0.48, metalness: 0.35 });
    const matRoof = new THREE.MeshStandardMaterial({ color: 0x5d392d, roughness: 0.68 });
    const matGlass = new THREE.MeshStandardMaterial({ color: 0x2b2421, roughness: 0.35, metalness: 0.25 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.28, metalness: 0.72 });
    const matMarble = new THREE.MeshStandardMaterial({ color: 0xefe9de, roughness: 0.5 });

    // Stone square plaza
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.24, 9.2), matPlaza);
    plaza.position.y = -0.58;
    group.add(plaza);

    // Side park strips + rounded heritage trees
    [-4.3, 4.3].forEach((x) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 7.6), matLawn);
      strip.position.set(x, -0.42, -0.1);
      group.add(strip);

      [-2.1, 1.3].forEach((tz) => {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.75, 8), matRoof);
        trunk.position.set(x, -0.02, tz);
        group.add(trunk);

        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), matLawn);
        crown.scale.set(1, 1.05, 1);
        crown.position.set(x, 0.58, tz);
        group.add(crown);
      });
    });

    // Main nave body behind twin towers
    const nave = new THREE.Mesh(new THREE.BoxGeometry(3.25, 2.25, 4.45), matBrick);
    nave.position.set(0, 0.68, -1.15);
    group.add(nave);

    // Low side aisles
    [-2.05, 2.05].forEach((x) => {
      const aisle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 4.15), matBrickDark);
      aisle.position.set(x, 0.23, -1.1);
      group.add(aisle);

      const aisleRoof = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 4.25), matRoof);
      aisleRoof.position.set(x, 0.96, -1.1);
      aisleRoof.rotation.z = x < 0 ? 0.28 : -0.28;
      group.add(aisleRoof);

      // Buttresses & side stained-glass windows
      [-2.4, -1.4, -0.4, 0.45].forEach((wz) => {
        const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.45, 0.22), matStone);
        buttress.position.set(x + (x < 0 ? -0.42 : 0.42), 0.26, wz);
        group.add(buttress);

        const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.34), matGlass);
        win.position.set(x + (x < 0 ? -0.48 : 0.48), 0.32, wz + 0.48);
        group.add(win);
      });
    });

    // Nave pitched roof (prism approximated with 4-sided cone)
    const naveRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 2.38, 1.18, 4), matRoof);
    naveRoof.geometry.rotateY(Math.PI / 4);
    naveRoof.scale.set(0.98, 1, 1.38);
    naveRoof.position.set(0, 2.36, -1.15);
    group.add(naveRoof);

    // Semi-circular apse at the back
    const apse = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.22, 1.95, 16), matBrickDark);
    apse.position.set(0, 0.52, -3.35);
    group.add(apse);

    const apseCap = new THREE.Mesh(new THREE.ConeGeometry(1.26, 0.85, 16), matRoof);
    apseCap.position.set(0, 1.9, -3.35);
    group.add(apseCap);

    // Front central gable facade connecting twin towers
    const facadeCenter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.55, 0.95), matBrick);
    facadeCenter.position.set(0, 0.82, 1.12);
    group.add(facadeCenter);

    const pediment = new THREE.Mesh(new THREE.ConeGeometry(1.38, 0.95, 4), matBrickDark);
    pediment.geometry.rotateY(Math.PI / 4);
    pediment.scale.set(1.08, 1, 0.52);
    pediment.position.set(0, 2.52, 1.12);
    group.add(pediment);

    // Main arched entrance portal & steps
    const stepBase = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.2, 1.05), matStone);
    stepBase.position.set(0, -0.36, 1.72);
    group.add(stepBase);

    [-1.45, 0, 1.45].forEach((px, idx) => {
      const h = idx === 1 ? 1.05 : 0.78;
      const w = idx === 1 ? 0.68 : 0.46;
      const archFrame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.14, 0.14), matStone);
      archFrame.position.set(px, 0.08 + (idx === 1 ? 0.08 : 0), 1.62);
      group.add(archFrame);

      const door = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), matGlass);
      door.position.set(px, 0.04 + (idx === 1 ? 0.08 : 0), 1.63);
      group.add(door);
    });

    // Rose window & clock dial above main portal
    const roseRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 10, 24), matStone);
    roseRim.position.set(0, 1.56, 1.62);
    group.add(roseRim);

    const roseGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 20), matGlass);
    roseGlass.rotation.x = Math.PI / 2;
    roseGlass.position.set(0, 1.56, 1.6);
    group.add(roseGlass);

    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.76, 0.07), matGold);
      spoke.position.set(0, 1.56, 1.63);
      spoke.rotation.z = (i * Math.PI) / 4;
      group.add(spoke);
    }

    const clockDial = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 18), matMarble);
    clockDial.rotation.x = Math.PI / 2;
    clockDial.position.set(0, 2.38, 1.6);
    group.add(clockDial);

    const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.035, 8, 18), matGold);
    clockRim.position.set(0, 2.38, 1.62);
    group.add(clockRim);

    // Iconic Twin Bell Towers
    [-1.48, 1.48].forEach((tx) => {
      const lower = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.95, 1.12), matBrick);
      lower.position.set(tx, 0.52, 1.12);
      group.add(lower);

      const band1 = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 1.26), matStone);
      band1.position.set(tx, 1.5, 1.12);
      group.add(band1);

      const mid = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.32, 1.02), matBrick);
      mid.position.set(tx, 2.22, 1.12);
      group.add(mid);

      // Louvered bell openings on 4 sides
      const louverFB = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.76, 1.06), matGlass);
      louverFB.position.set(tx, 2.24, 1.12);
      group.add(louverFB);

      const louverLR = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.76, 0.38), matGlass);
      louverLR.position.set(tx, 2.24, 1.12);
      group.add(louverLR);

      const band2 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.13, 1.18), matStone);
      band2.position.set(tx, 2.9, 1.12);
      group.add(band2);

      // Tall pyramidal spire
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.72, 4), matSpire);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(tx, 3.82, 1.12);
      group.add(spire);

      // Bronze cross at each spire tip
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.42, 0.045), matGold);
      crossV.position.set(tx, 4.78, 1.12);
      group.add(crossV);

      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.045), matGold);
      crossH.position.set(tx, 4.84, 1.12);
      group.add(crossH);
    });

    // Front statue pedestal (Đức Mẹ Hòa Bình)
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.56, 8), matStone);
    plinth.position.set(0, -0.18, 3.25);
    group.add(plinth);

    const figure = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 0.52, 10), matMarble);
    figure.position.set(0, 0.34, 3.25);
    group.add(figure);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), matMarble);
    head.position.set(0, 0.65, 3.25);
    group.add(head);

    return group;
  }

  /* ------------------------------------------------------------------------
     UBND Thành phố — Symmetric cream-yellow Beaux-Arts palace, arched
     arcade, terracotta hipped roofs, central clocktower & flagpole
     ------------------------------------------------------------------------ */
  function createUBND(THREE) {
    const group = new THREE.Group();

    const matPlaza = new THREE.MeshStandardMaterial({ color: 0xcbc0ae, roughness: 0.85 });
    const matLawn = new THREE.MeshStandardMaterial({ color: 0x4f6d48, roughness: 0.92 });
    const matHedge = new THREE.MeshStandardMaterial({ color: 0x3a5436, roughness: 0.9 });
    const matWall = new THREE.MeshStandardMaterial({ color: 0xf4e3b5, roughness: 0.68 });
    const matCream = new THREE.MeshStandardMaterial({ color: 0xfff3d4, roughness: 0.6 });
    const matPlinth = new THREE.MeshStandardMaterial({ color: 0xb7a790, roughness: 0.8 });
    const matRoof = new THREE.MeshStandardMaterial({ color: 0x973326, roughness: 0.62 });
    const matSlate = new THREE.MeshStandardMaterial({ color: 0x494542, roughness: 0.48, metalness: 0.32 });
    const matWindow = new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.42 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.28, metalness: 0.72 });
    const matFlag = new THREE.MeshStandardMaterial({ color: 0x9e1f1a, roughness: 0.65, side: THREE.DoubleSide });

    // Forecourt plaza
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.24, 8.2), matPlaza);
    plaza.position.y = -0.58;
    group.add(plaza);

    // Front symmetric garden beds
    [-3.15, 3.15].forEach((gx) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 1.5), matCream);
      curb.position.set(gx, -0.44, 2.55);
      group.add(curb);

      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.11, 1.28), matLawn);
      bed.position.set(gx, -0.4, 2.55);
      group.add(bed);

      const hedge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 0.36), matHedge);
      hedge.position.set(gx, -0.26, 2.55);
      group.add(hedge);
    });

    // Main horizontal stone base plinth
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.36, 3.1), matPlinth);
    basePlinth.position.set(0, -0.28, -0.45);
    group.add(basePlinth);

    // Left & right symmetric palace wings
    [-2.75, 2.75].forEach((wx) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.35, 1.72, 2.45), matWall);
      wing.position.set(wx, 0.76, -0.45);
      group.add(wing);

      const midBand = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.1, 2.58), matCream);
      midBand.position.set(wx, 0.78, -0.45);
      group.add(midBand);

      const cornice = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.14, 2.62), matCream);
      cornice.position.set(wx, 1.62, -0.45);
      group.add(cornice);

      // Wing windows (ground & upper)
      [-1.08, -0.36, 0.36, 1.08].forEach((ox) => {
        const wLow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.08), matWindow);
        wLow.position.set(wx + ox, 0.32, 0.78);
        group.add(wLow);

        const wUp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.54, 0.08), matWindow);
        wUp.position.set(wx + ox, 1.22, 0.78);
        group.add(wUp);

        const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.66, 0.1), matCream);
        pilaster.position.set(wx + ox + 0.34, 0.76, 0.8);
        group.add(pilaster);
      });

      // Terracotta hipped wing roof
      const wingRoof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 0.72, 4), matRoof);
      wingRoof.geometry.rotateY(Math.PI / 4);
      wingRoof.scale.set(1.26, 1, 0.92);
      wingRoof.position.set(wx, 2.02, -0.45);
      group.add(wingRoof);
    });

    // Raised corner end pavilions
    [-4.3, 4.3].forEach((cx) => {
      const pav = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.02, 2.68), matWall);
      pav.position.set(cx, 0.9, -0.45);
      group.add(pav);

      const pavTrim = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.13, 2.82), matCream);
      pavTrim.position.set(cx, 1.92, -0.45);
      group.add(pavTrim);

      const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(1.06, 0.78, 4), matRoof);
      pavRoof.geometry.rotateY(Math.PI / 4);
      pavRoof.scale.set(0.95, 1, 1.5);
      pavRoof.position.set(cx, 2.34, -0.45);
      group.add(pavRoof);
    });

    // Grand central pavilion
    const center = new THREE.Mesh(new THREE.BoxGeometry(2.65, 2.18, 2.86), matWall);
    center.position.set(0, 0.98, -0.35);
    group.add(center);

    const centerMid = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.12, 3.04), matCream);
    centerMid.position.set(0, 0.94, -0.35);
    group.add(centerMid);

    const centerTop = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.16, 3.08), matCream);
    centerTop.position.set(0, 2.08, -0.35);
    group.add(centerTop);

    // Front ceremonial stairs
    for (let i = 0; i < 4; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(2.2 - i * 0.12, 0.09, 0.34), matCream);
      st.position.set(0, -0.38 + i * 0.09, 1.38 - i * 0.22);
      group.add(st);
    }

    // 3 arched central entrance portals & upper balcony arches
    [-0.78, 0, 0.78].forEach((ax) => {
      const archDoor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.78, 0.1), matWindow);
      archDoor.position.set(ax, 0.38, 1.09);
      group.add(archDoor);

      const archTop = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.68, 0.1), matWindow);
      archTop.position.set(ax, 1.48, 1.09);
      group.add(archTop);
    });

    // Front central pediment & balcony
    const balcony = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.12, 0.42), matCream);
    balcony.position.set(0, 1.04, 1.18);
    group.add(balcony);

    // Central clocktower / belfry
    const towerBase = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.98, 1.52), matWall);
    towerBase.position.set(0, 2.64, -0.25);
    group.add(towerBase);

    const towerCornice = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 1.72), matCream);
    towerCornice.position.set(0, 3.16, -0.25);
    group.add(towerCornice);

    // Classic front clock dial on central tower
    const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 22), matGold);
    clockRim.position.set(0, 2.7, 0.54);
    group.add(clockRim);

    const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 22), matCream);
    clockFace.rotation.x = Math.PI / 2;
    clockFace.position.set(0, 2.7, 0.52);
    group.add(clockFace);

    // Mansard cupola dome
    const cupola = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.92, 4), matSlate);
    cupola.rotation.y = Math.PI / 4;
    cupola.position.set(0, 3.68, -0.25);
    group.add(cupola);

    const lanternCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.42), matCream);
    lanternCap.position.set(0, 4.18, -0.25);
    group.add(lanternCap);

    // Central flagpole with national flag
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.038, 1.1, 8), matGold);
    pole.position.set(0, 4.82, -0.25);
    group.add(pole);

    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.48), matFlag);
    flag.position.set(0.39, 5.12, -0.25);
    group.add(flag);

    const star = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.014, 5), matGold);
    star.rotation.x = Math.PI / 2;
    star.position.set(0.39, 5.12, -0.242);
    group.add(star);

    return group;
  }

  /* ------------------------------------------------------------------------
     Đền Bến Dược — Củ Chi memorial temple hall with curved red-tiled roofs,
     crimson timber pillars, bronze incense urn & iconic 9-tier Memorial Tower
     ------------------------------------------------------------------------ */
  function createDenBenDuoc(THREE) {
    const group = new THREE.Group();

    const matGround = new THREE.MeshStandardMaterial({ color: 0xbcae97, roughness: 0.88 });
    const matGranite = new THREE.MeshStandardMaterial({ color: 0x8a7d6c, roughness: 0.78 });
    const matStone = new THREE.MeshStandardMaterial({ color: 0xe3d2b6, roughness: 0.66 });
    const matWall = new THREE.MeshStandardMaterial({ color: 0xead8b5, roughness: 0.7 });
    const matCrimson = new THREE.MeshStandardMaterial({ color: 0x7e201a, roughness: 0.56 });
    const matRoof = new THREE.MeshStandardMaterial({ color: 0x9b2f21, roughness: 0.62 });
    const matRoofDark = new THREE.MeshStandardMaterial({ color: 0x722016, roughness: 0.66 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.3, metalness: 0.7 });
    const matFoliage = new THREE.MeshStandardMaterial({ color: 0x45623c, roughness: 0.9 });
    const matTrunk = new THREE.MeshStandardMaterial({ color: 0x5c412d, roughness: 0.88 });

    // Broad warm sandstone courtyard
    const ground = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.24, 9.2), matGround);
    ground.position.y = -0.58;
    group.add(ground);

    // Subtle Củ Chi garden greenery framing flanks
    [[-4.4, -2.5], [-4.5, 1.4], [4.55, 2.1], [-3.2, -3.5]].forEach(([tx, tz]) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.85, 8), matTrunk);
      trunk.position.set(tx, -0.06, tz);
      group.add(trunk);

      const foliage = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.25, 7), matFoliage);
      foliage.position.set(tx, 0.72, tz);
      group.add(foliage);
    });

    // Main Temple Hall (Chánh điện) shifted slightly left so tower reads cleanly
    const hallX = -1.25;
    const hallZ = -0.35;

    const hallPlatform = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.42, 4.1), matGranite);
    hallPlatform.position.set(hallX, -0.26, hallZ);
    group.add(hallPlatform);

    // Front granite steps
    for (let i = 0; i < 4; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.3), matStone);
      step.position.set(hallX, -0.4 + i * 0.1, hallZ + 2.28 - i * 0.2);
      group.add(step);
    }

    // Incense burner urn (đỉnh đồng) in front courtyard
    const urnBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.18, 12), matGranite);
    urnBase.position.set(hallX, -0.36, hallZ + 2.95);
    group.add(urnBase);

    const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.36, 12), matGold);
    urn.position.set(hallX, -0.08, hallZ + 2.95);
    group.add(urn);

    // Inner sanctuary walls
    const hallBody = new THREE.Mesh(new THREE.BoxGeometry(3.85, 1.48, 2.75), matWall);
    hallBody.position.set(hallX, 0.68, hallZ - 0.1);
    group.add(hallBody);

    // Sanctuary crimson doors
    [-0.65, 0, 0.65].forEach((dx) => {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.96, 0.08), matCrimson);
      door.position.set(hallX + dx, 0.42, hallZ + 1.29);
      group.add(door);
    });

    // Front colonnade of crimson timber pillars
    [-1.95, -1.17, -0.39, 0.39, 1.17, 1.95].forEach((px) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 1.46, 12), matCrimson);
      col.position.set(hallX + px, 0.68, hallZ + 1.56);
      group.add(col);

      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.12, 12), matStone);
      foot.position.set(hallX + px, 0.01, hallZ + 1.56);
      group.add(foot);
    });

    // Lower double-tiered curved terracotta roof skirt
    const roofLow = new THREE.Mesh(new THREE.ConeGeometry(3.45, 0.7, 4), matRoofDark);
    roofLow.geometry.rotateY(Math.PI / 4);
    roofLow.scale.set(1.24, 1, 0.92);
    roofLow.position.set(hallX, 1.66, hallZ + 0.02);
    group.add(roofLow);

    // Clerestory frieze
    const clerestory = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.36, 1.95), matCrimson);
    clerestory.position.set(hallX, 1.98, hallZ - 0.04);
    group.add(clerestory);

    // Upper sweeping pitched roof
    const roofUp = new THREE.Mesh(new THREE.ConeGeometry(2.65, 0.96, 4), matRoof);
    roofUp.geometry.rotateY(Math.PI / 4);
    roofUp.scale.set(1.22, 1, 0.88);
    roofUp.position.set(hallX, 2.52, hallZ - 0.04);
    group.add(roofUp);

    // Ridge beam + upturned gold finials
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.14), matGold);
    ridge.position.set(hallX, 2.94, hallZ - 0.04);
    group.add(ridge);

    [-1.16, 1.16].forEach((rx) => {
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 6), matGold);
      finial.position.set(hallX + rx, 3.04, hallZ - 0.04);
      finial.rotation.z = rx < 0 ? 0.35 : -0.35;
      group.add(finial);
    });

    // Iconic 9-tier Bến Dược Memorial Tower (offset right-rear)
    const towX = 3.1;
    const towZ = -0.85;

    const towBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 2.2), matGranite);
    towBase.position.set(towX, -0.25, towZ);
    group.add(towBase);

    let curY = -0.02;
    for (let tier = 0; tier < 9; tier++) {
      const t = tier / 8;
      const bodyW = 1.48 - t * 0.82;
      const bodyH = 0.44 - t * 0.06;

      const body = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyW), matStone);
      body.position.set(towX, curY + bodyH / 2, towZ);
      group.add(body);

      // Subtle arched window recess on front & right faces
      if (tier < 8) {
        const nicheF = new THREE.Mesh(
          new THREE.BoxGeometry(bodyW * 0.28, bodyH * 0.56, bodyW + 0.04),
          matCrimson
        );
        nicheF.position.set(towX, curY + bodyH * 0.48, towZ);
        group.add(nicheF);

        const nicheS = new THREE.Mesh(
          new THREE.BoxGeometry(bodyW + 0.04, bodyH * 0.56, bodyW * 0.28),
          matCrimson
        );
        nicheS.position.set(towX, curY + bodyH * 0.48, towZ);
        group.add(nicheS);
      }

      // Projecting red-tiled mini eave after each tier
      const eave = new THREE.Mesh(
        new THREE.ConeGeometry(bodyW * 0.94, 0.22, 4),
        tier % 2 === 0 ? matRoof : matRoofDark
      );
      eave.rotation.y = Math.PI / 4;
      eave.position.set(towX, curY + bodyH + 0.07, towZ);
      group.add(eave);

      curY += bodyH + 0.1;
    }

    // Tower top bronze finial spire
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 8), matGold);
    spire.position.set(towX, curY + 0.42, towZ);
    group.add(spire);

    // Front ceremonial entrance gate pillars (Tam quan hint)
    [-2.05, -0.45].forEach((gx) => {
      const gatePillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 0.28), matCrimson);
      gatePillar.position.set(gx, 0.22, 3.25);
      group.add(gatePillar);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 4), matRoof);
      cap.rotation.y = Math.PI / 4;
      cap.position.set(gx, 0.98, 3.25);
      group.add(cap);
    });

    return group;
  }

  /* ------------------------------------------------------------------------
     Dinh Độc Lập — Crisp white modernist architecture, iconic bamboo-joint
     ("đốt trúc") brise-soleil facade screen, reflecting fountain & front lawn
     ------------------------------------------------------------------------ */
  function createDinhDocLap(THREE) {
    const group = new THREE.Group();

    const matLawn = new THREE.MeshStandardMaterial({ color: 0x4c6f46, roughness: 0.92 });
    const matDrive = new THREE.MeshStandardMaterial({ color: 0xd0c6b4, roughness: 0.86 });
    const matConcrete = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.56 });
    const matConcreteShade = new THREE.MeshStandardMaterial({ color: 0xdcd4c6, roughness: 0.64 });
    const matGlass = new THREE.MeshStandardMaterial({ color: 0x354045, roughness: 0.34, metalness: 0.35 });
    const matWater = new THREE.MeshStandardMaterial({ color: 0x61919c, roughness: 0.22, metalness: 0.26 });
    const matCarpet = new THREE.MeshStandardMaterial({ color: 0x8f241d, roughness: 0.78 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.3, metalness: 0.7 });
    const matFlag = new THREE.MeshStandardMaterial({ color: 0x9e1f1a, roughness: 0.65, side: THREE.DoubleSide });
    const matTree = new THREE.MeshStandardMaterial({ color: 0x3c5b38, roughness: 0.9 });
    const matTrunk = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.88 });

    // Front lawn ground plane
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.24, 9.2), matLawn);
    lawn.position.y = -0.58;
    group.add(lawn);

    // Cream driveway forecourt arc around reflecting fountain
    const court = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.65, 0.08, 40), matDrive);
    court.scale.set(1.22, 1, 0.68);
    court.position.set(0, -0.44, 1.85);
    group.add(court);

    // Reflecting fountain pool centered in front
    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.66, 0.16, 36), matConcreteShade);
    poolRim.scale.set(1.38, 1, 0.72);
    poolRim.position.set(0, -0.34, 2.05);
    group.add(poolRim);

    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.12, 36), matWater);
    poolWater.scale.set(1.38, 1, 0.72);
    poolWater.position.set(0, -0.3, 2.05);
    group.add(poolWater);

    const jetRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 24), matConcrete);
    jetRing.rotation.x = Math.PI / 2;
    jetRing.position.set(0, -0.22, 2.05);
    group.add(jetRing);

    // Subtle flanking lawn trees
    [[-4.6, 1.2], [-4.5, -1.6], [4.6, 1.2], [4.5, -1.6]].forEach(([tx, tz]) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.78, 8), matTrunk);
      trunk.position.set(tx, -0.06, tz);
      group.add(trunk);

      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), matTree);
      canopy.scale.set(1.05, 0.9, 1.05);
      canopy.position.set(tx, 0.54, tz);
      group.add(canopy);
    });

    // Ground podium & flanking side wings
    const podium = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.28, 3.85), matConcreteShade);
    podium.position.set(0, -0.32, -1.05);
    group.add(podium);

    // Recessed glazed ground floor volume
    const groundCore = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.92, 2.85), matGlass);
    groundCore.position.set(0, 0.28, -1.05);
    group.add(groundCore);

    // Ground entrance steps + red ceremonial carpet runner
    for (let i = 0; i < 3; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 0.34), matConcrete);
      st.position.set(0, -0.38 + i * 0.08, 0.98 - i * 0.22);
      group.add(st);
    }

    const carpet = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.03, 1.15), matCarpet);
    carpet.position.set(0, -0.17, 0.62);
    group.add(carpet);

    // Sweeping cantilevered ground entrance canopy
    const canopySlab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 1.15), matConcrete);
    canopySlab.position.set(0, 0.74, 0.62);
    group.add(canopySlab);

    [-1.12, 1.12].forEach((cx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 0.14), matConcrete);
      col.position.set(cx, 0.24, 1.02);
      group.add(col);
    });

    // First-floor deck slab separating base from screen facade
    const deck1 = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.18, 3.7), matConcrete);
    deck1.position.set(0, 0.84, -0.95);
    group.add(deck1);

    // Main upper glass core recessed behind bamboo screen
    const upperCore = new THREE.Mesh(new THREE.BoxGeometry(7.35, 1.38, 2.85), matGlass);
    upperCore.position.set(0, 1.62, -1.05);
    group.add(upperCore);

    // Iconic bamboo-joint ("đốt trúc") brise-soleil facade screen
    const numFins = 19;
    const finSpan = 7.4;
    for (let i = 0; i < numFins; i++) {
      const fx = -finSpan / 2 + (i * finSpan) / (numFins - 1);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.48, 0.34), matConcrete);
      fin.position.set(fx, 1.62, 0.56);
      group.add(fin);

      // Subtle flared joints evoking sculpted bamboo nodes
      [1.22, 1.98].forEach((ny) => {
        const node = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.38), matConcreteShade);
        node.position.set(fx, ny, 0.56);
        group.add(node);
      });
    }

    // Horizontal upper balcony band framing the bamboo screen
    const midScreenRail = new THREE.Mesh(new THREE.BoxGeometry(7.85, 0.1, 0.4), matConcrete);
    midScreenRail.position.set(0, 1.56, 0.56);
    group.add(midScreenRail);

    // Wide overhanging modernist roof slab
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(8.55, 0.22, 3.95), matConcrete);
    roofSlab.position.set(0, 2.42, -0.95);
    group.add(roofSlab);

    const roofFascia = new THREE.Mesh(new THREE.BoxGeometry(8.62, 0.09, 4.02), matConcreteShade);
    roofFascia.position.set(0, 2.52, -0.95);
    group.add(roofFascia);

    // Stepped upper penthouse / ceremonial terrace volume ("Tứ phương vô sự")
    const pentCore = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.58, 2.1), matGlass);
    pentCore.position.set(0, 2.86, -1.05);
    group.add(pentCore);

    [-1.4, -0.7, 0, 0.7, 1.4].forEach((px) => {
      const pCol = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.12), matConcrete);
      pCol.position.set(px, 2.86, 0.08);
      group.add(pCol);
    });

    const pentRoof = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.16, 2.55), matConcrete);
    pentRoof.position.set(0, 3.22, -0.95);
    group.add(pentRoof);

    // Slender central rooftop flagpole with Vietnam flag
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 1.18, 8), matGold);
    mast.position.set(0, 3.88, -0.95);
    group.add(mast);

    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.48), matFlag);
    flag.position.set(0.38, 4.2, -0.95);
    group.add(flag);

    const star = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.014, 5), matGold);
    star.rotation.x = Math.PI / 2;
    star.position.set(0.38, 4.2, -0.942);
    group.add(star);

    return group;
  }

  function renderFallback(container, modelKey, message) {
    const title = escapeHtml(metadata()[modelKey]?.name || 'Mô hình 3D');
    container.innerHTML = `
      <div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;color:#f6dfad;">
        ${getFallbackSVG()}
        <strong style="font-size:1.08rem;margin-bottom:6px;">${title}</strong>
        <p style="max-width:440px;font-size:0.9rem;line-height:1.6;opacity:0.86;margin:0;">${escapeHtml(message)}</p>
      </div>`;
  }

  function mountViewer(containerId, initialModelKey, loadScript) {
    const container = document.getElementById(containerId);
    if (!container) return null;

    if (typeof THREE === 'undefined') {
      renderFallback(
        container,
        initialModelKey,
        'Trình duyệt đang ở chế độ ngoại tuyến nên chưa tải được thư viện WebGL Three.js. Vui lòng kết nối Internet để xoay mô hình 3D tương tác.'
      );
      return null;
    }

    container.innerHTML = '';
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 410;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(BASE_CAM.x, BASE_CAM.y, BASE_CAM.z);
    camera.lookAt(0, LOOK_AT_Y, 0);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (err) {
      renderFallback(
        container,
        initialModelKey,
        'Thiết bị hiện không hỗ trợ WebGL để hiển thị mô hình 3D tương tác.'
      );
      return null;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(getTargetPixelRatio());
    if (THREE.SRGBColorSpace) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else renderer.outputEncoding=THREE.sRGBEncoding;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=.82;

    const dom = renderer.domElement;
    dom.setAttribute('role', 'img');
    dom.setAttribute(
      'aria-label',
      `Mô hình 3D ${metadata()[initialModelKey]?.name || 'di tích lịch sử'}`
    );
    dom.style.display = 'block';
    dom.style.width = '100%';
    dom.style.height = '100%';

    container.appendChild(dom);

    // Warm bronze & soft studio daylight lighting (zero harsh neon cyan)
    const hemi = new THREE.HemisphereLight(0xf7efe0, 0x7a6244, 0.78);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe6bd, 1.18);
    keyLight.position.set(6.5, 10.5, 7.2);
    scene.add(keyLight);

    const fillBounce = new THREE.DirectionalLight(0xe6dcc8, 0.42);
    fillBounce.position.set(-5.5, 3.8, 5.2);
    scene.add(fillBounce);

    const softRim = new THREE.DirectionalLight(0xc2d0d6, 0.34);
    softRim.position.set(-6.0, 5.5, -6.5);
    scene.add(softRim);

    const reducedMotion = prefersReducedMotion();
    let currentGroup = null;
    let currentModelKey = initialModelKey || 'nharong';
    let autoRotate = !reducedMotion;
    let interactive = containerId==='studio-3d-canvas' ? window.innerWidth>=768 : !isTouchFirstDevice();
    let isDragging = false;
    let activePointerId = null;
    let prevX = 0;
    let prevY = 0;

    let rotY = DEFAULT_ROT_Y;
    let rotX = DEFAULT_ROT_X;
    let zoom = 1;
    let targetRotY = DEFAULT_ROT_Y;
    let targetRotX = DEFAULT_ROT_X;
    let targetZoom = 1;

    function syncTouchAction() {
      dom.style.touchAction = interactive ? 'none' : 'pan-y';
      dom.style.cursor = interactive ? (isDragging ? 'grabbing' : 'grab') : 'default';
    }
    syncTouchAction();

    let speed=1, view, pending, currentSrc;
    const notice=document.createElement('div');
    notice.className='model-status';
    notice.setAttribute('role','status');
    container.appendChild(notice);
    function configure(m) {
      view=m;
      autoRotate=m.autoRotate && !reducedMotion;
      speed=m.rotationSpeed/100;
      rotY=targetRotY=m.angle*Math.PI/180;
      rotX=targetRotX=m.tilt*Math.PI/180;
      zoom=targetZoom=100/m.magnify;
      hemi.intensity=.78*m.lighting/100;
      keyLight.intensity=1.18*m.lighting/100;
      fillBounce.intensity=.42*m.lighting/100;
      softRim.intensity=.34*m.lighting/100;
      dom.setAttribute('aria-label','Mô hình 3D '+m.name);
    }
    async function loadExternal(url,signal) {
      notice.textContent='Đang tải mô hình 3D…';
      try {
        await loadScript('assets/vendor/GLTFLoader.js');
        const response=await fetch(url,{signal});
        if(!response.ok)throw Error();
        const bytes=await response.arrayBuffer();
        if(signal.aborted)return;
        const manager=new THREE.LoadingManager();
        manager.setURLModifier(src=>{if(!src.startsWith('blob:'))throw Error();return src;});
        const {scene:model}=await new Promise((resolve,reject)=>new THREE.GLTFLoader(manager).parse(bytes,'',resolve,reject));
        if(signal.aborted){disposeGroup(model);return;}
        const bounds=new THREE.Box3().setFromObject(model);
        const sphere=bounds.getBoundingSphere(new THREE.Sphere());
        if(!(sphere.radius>0 && Number.isFinite(sphere.radius))){disposeGroup(model);throw Error();}
        model.position.sub(sphere.center);
        const scaled=new THREE.Group();
        scaled.add(model);
        scaled.scale.setScalar(2.85/sphere.radius);
        scaled.position.y=LOOK_AT_Y;
        currentGroup=new THREE.Group();
        currentGroup.add(scaled);
        scene.add(currentGroup);
        notice.textContent='';
        dom.dataset.loaded=url;
        renderImmediate();
      } catch {
        if(!signal.aborted)notice.textContent='Không mở được mô hình. Hãy thử lại hoặc chọn mô hình khác.';
      }
    }
    function loadModel(key) {
      const nextKey = metadata()[key] ? key : 'nharong';
      pending?.abort();
      notice.textContent='';
      delete dom.dataset.loaded;
      configure(metadata()[nextKey]);
      currentSrc=view.modelSrc;
      if (currentGroup) {
        scene.remove(currentGroup);
        disposeGroup(currentGroup);
        currentGroup = null;
      }
      currentModelKey = nextKey;
      if(currentSrc) {
        pending=new AbortController();
        loadExternal(currentSrc,pending.signal);
        return;
      }
      if (nextKey === 'nhathoducba') currentGroup = createNhaThoDucBa(THREE);
      else if (nextKey === 'ubnd') currentGroup = createUBND(THREE);
      else if (nextKey === 'denbenduoc') currentGroup = createDenBenDuoc(THREE);
      else if (nextKey === 'dinhdoclap') currentGroup = createDinhDocLap(THREE);
      else if (nextKey === 'langbac') currentGroup = createLangBac(THREE);
      else if (nextKey === 'benthanh') currentGroup = createBenThanh(THREE);
      else currentGroup = createBenNhaRong(THREE);

      // Legacy model colors were specified as display hex values.
      const paints=new Set();
      currentGroup.traverse(mesh=>{if(mesh.material?.color)paints.add(mesh.material);});
      paints.forEach(p=>p.color.convertSRGBToLinear());
      currentGroup.rotation.y = rotY;
      currentGroup.rotation.x = rotX;
      scene.add(currentGroup);
      dom.dataset.loaded=nextKey;
    }

    loadModel(currentModelKey);

    // Drag-to-orbit only (no wheel hijacking to prevent page scroll-traps)
    const onPointerDown = (e) => {
      if (!interactive) return;
      isDragging = true;
      activePointerId = e.pointerId;
      prevX = e.clientX;
      prevY = e.clientY;
      if (typeof dom.setPointerCapture === 'function') {
        try {
          dom.setPointerCapture(e.pointerId);
        } catch (_) {
          // Ignore if capture is unavailable for synthetic pointers
        }
      }
      syncTouchAction();
    };

    const onPointerMove = (e) => {
      if (!interactive || !isDragging) return;
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      targetRotY += dx * 0.0095;
      targetRotX = Math.max(MIN_ROT_X, Math.min(MAX_ROT_X, targetRotX + dy * 0.0075));
    };

    const onPointerUp = (e) => {
      if (activePointerId !== null && e && e.pointerId !== activePointerId) return;
      isDragging = false;
      activePointerId = null;
      syncTouchAction();
    };

    const onContextLost = (e) => {
      e.preventDefault();
      stopLoop();
      renderFallback(
        container,
        currentModelKey,
        'Bối cảnh WebGL tạm thời bị gián đoạn. Vui lòng tải lại trang để xem lại mô hình 3D.'
      );
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('webglcontextlost', onContextLost);

    let animId = null;
    let disposed = false;
    let isVisible = true;
    let needsRender = false;
    let lastFrameTime = null;
    let resizeObserver = null;
    let intersectionObserver = null;

    function canAnimate() {
      return !disposed && isVisible && !document.hidden;
    }

    function stopLoop() {
      if (animId !== null) {
        cancelAnimationFrame(animId);
        animId = null;
      }
      lastFrameTime = null;
    }

    function frameCamera(){
      const fit=currentSrc?Math.max(1,1/camera.aspect):Math.max(1.36,2.14/camera.aspect);
      camera.position.set(BASE_CAM.x,BASE_CAM.y,BASE_CAM.z).multiplyScalar(zoom*fit);
      camera.lookAt(0,LOOK_AT_Y,0);
    }
    function renderFrame(dtScale) {
      if (disposed) return;
      if (autoRotate && !isDragging) {
        targetRotY += 0.0038 * dtScale * speed;
      }

      const damping = reducedMotion ? 1 : 0.12;
      rotY += (targetRotY - rotY) * damping;
      rotX += (targetRotX - rotX) * damping;
      zoom += (targetZoom - zoom) * damping;

      if (currentGroup) {
        currentGroup.rotation.y = rotY;
        currentGroup.rotation.x = rotX;
      }

      frameCamera();

      renderer.render(scene, camera);
      needsRender = false;
    }

    function renderImmediate() {
      if (canAnimate()) {
        if (currentGroup) {
          currentGroup.rotation.y = rotY;
          currentGroup.rotation.x = rotX;
        }
        frameCamera();
        renderer.render(scene, camera);
        needsRender = false;
      } else {
        needsRender = true;
      }
    }

    function startLoop() {
      if (!canAnimate() || animId !== null) return;
      if (needsRender) {
        renderImmediate();
      }
      lastFrameTime = null;
      animId = requestAnimationFrame(animate);
    }

    function syncPlayback() {
      if (canAnimate()) {
        startLoop();
      } else {
        stopLoop();
      }
    }

    const onVisibilityChange = () => {
      syncPlayback();
    };

    function updateSize() {
      if (disposed) return;
      if (!container.isConnected) {
        dispose();
        return;
      }
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(getTargetPixelRatio());
        renderer.setSize(w, h);
        renderImmediate();
      }
    }

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateSize);
      resizeObserver.observe(container);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[entries.length - 1];
          if (!entry) return;
          isVisible = Boolean(entry.isIntersecting);
          syncPlayback();
        },
        { threshold: 0.01 }
      );
      intersectionObserver.observe(container);
    }
    window.addEventListener('resize', updateSize);
    document.addEventListener('visibilitychange', onVisibilityChange);

    function dispose() {
      if (disposed) return;
      pending?.abort();
      notice.remove();
      disposed = true;
      stopLoop();
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      if (intersectionObserver) {
        intersectionObserver.disconnect();
        intersectionObserver = null;
      }
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', updateSize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (currentGroup) {
        scene.remove(currentGroup);
        disposeGroup(currentGroup);
        currentGroup = null;
      }
      renderer.dispose();
      renderer.forceContextLoss();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    }

    function animate(now) {
      if (disposed) return;
      if (!container.isConnected) {
        dispose();
        return;
      }
      if (!canAnimate()) {
        stopLoop();
        return;
      }
      const dtScale =
        lastFrameTime === null ? 1 : Math.min(2.5, Math.max(0.25, (now - lastFrameTime) / 16.6667));
      lastFrameTime = now;

      renderFrame(dtScale);
      animId = requestAnimationFrame(animate);
    }

    // Initial render + start loop if visible and tab is active
    renderImmediate();
    startLoop();

    return {
      switchModel(key) {
        if(key===currentModelKey && currentSrc===metadata()[key].modelSrc && currentGroup)configure(metadata()[key]);
        else loadModel(key);
        renderImmediate();
      },
      toggleAutoRotate() {
        autoRotate = !autoRotate;
        return autoRotate;
      },
      isAutoRotating() {
        return autoRotate;
      },
      zoomIn() {
        targetZoom = Math.max(MIN_ZOOM, +(targetZoom - 0.14).toFixed(3));
        if (reducedMotion || animId === null) {
          zoom = targetZoom;
          renderImmediate();
        }
        return targetZoom;
      },
      zoomOut() {
        targetZoom = Math.min(MAX_ZOOM, +(targetZoom + 0.14).toFixed(3));
        if (reducedMotion || animId === null) {
          zoom = targetZoom;
          renderImmediate();
        }
        return targetZoom;
      },
      setInteractive(enabled) {
        interactive = Boolean(enabled);
        if (!interactive) {
          isDragging = false;
          activePointerId = null;
        }
        syncTouchAction();
        return interactive;
      },
      isInteractive() {
        return interactive;
      },
      resetView() {
        targetRotY = view.angle*Math.PI/180;
        targetRotX = view.tilt*Math.PI/180;
        targetZoom = 100/view.magnify;
        if (reducedMotion || animId === null) {
          rotY = targetRotY;
          rotX = targetRotX;
          zoom = targetZoom;
          renderImmediate();
        }
      },
      dispose
    };
  }

  return {
    get MODEL_META(){return metadata();},
    mountViewer
  };
})();
