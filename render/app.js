import * as THREE from 'three';
import confetti from 'canvas-confetti';

const GIFT_COLORS = {
    ruby:    { box: 0x9f2b2b, ribbon: 0xe6c87c, hex: '#C84B4B' },
    gold:    { box: 0xc9a24b, ribbon: 0xf8f3e6, hex: '#E6C87C' },
    emerald: { box: 0x1b6b4f, ribbon: 0xe6c87c, hex: '#34A87B' },
    frost:   { box: 0x4b7fa3, ribbon: 0xf0f6fa, hex: '#7DB2D6' },
    violet:  { box: 0x5c4b82, ribbon: 0xe6c87c, hex: '#9A88C4' },
    rose:    { box: 0xa3485a, ribbon: 0xf5e6ca, hex: '#D47B8C' }
};

const TREE_THEMES = {
    emerald:  { foliage: [0x0f3b28, 0x144932, 0x18563b, 0x1c6244, 0x206d4c, 0x257754, 0x2a825d], snowTint: 0xdbe4e0 },
    frosted:  { foliage: [0x264852, 0x315c69, 0x3e7180, 0x4f8796, 0x679dab, 0x82b3bf, 0xa2cad4], snowTint: 0xe8f1f5 },
    midnight: { foliage: [0x142136, 0x192b47, 0x1f3659, 0x26426e, 0x2d4e82, 0x375d96, 0x436cab], snowTint: 0xdce3f0 }
};

let activeTreeController = null;

function isUnlockedNow(unlockIso) {
    const params = new URLSearchParams(window.location.search);
    if (params.get('preview') === 'unlock') return true;
    const target = Date.parse(unlockIso || '2026-12-25T22:00:00+05:30');
    return Date.now() >= target;
}

function buildStarMesh(colorHex = 0xe6c87c) {
    const shape = new THREE.Shape();
    const outer = 0.36, inner = 0.14;
    for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outer : inner;
        const a = (i * Math.PI) / 5 + Math.PI / 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2 });
    geo.center();
    const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: 0xd4af37,
        emissiveIntensity: 0.55,
        metalness: 0.82,
        roughness: 0.18
    });
    return new THREE.Mesh(geo, mat);
}

function buildGiftBox3D(gift, index) {
    const pal = GIFT_COLORS[gift.color] || GIFT_COLORS.ruby;
    const group = new THREE.Group();

    const w = 0.40 + (index % 3) * 0.07;
    const h = 0.30 + ((index + 1) % 3) * 0.06;
    const d = 0.40 + ((index + 2) % 3) * 0.06;

    const boxMat = new THREE.MeshStandardMaterial({ color: pal.box, roughness: 0.52, metalness: 0.12 });
    const ribMat = new THREE.MeshStandardMaterial({ color: pal.ribbon, roughness: 0.22, metalness: 0.72, emissive: pal.ribbon, emissiveIntensity: 0.08 });

    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
    box.position.y = h / 2;
    box.userData.giftIndex = index;
    group.add(box);

    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.025, h + 0.018, 0.06), ribMat);
    rib1.position.y = h / 2;
    rib1.userData.giftIndex = index;
    group.add(rib1);

    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, h + 0.018, d + 0.025), ribMat);
    rib2.position.y = h / 2;
    rib2.userData.giftIndex = index;
    group.add(rib2);

    const bow1 = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.02, 8, 16), ribMat);
    bow1.position.set(-0.055, h + 0.045, 0);
    bow1.rotation.z = 0.52;
    bow1.userData.giftIndex = index;
    group.add(bow1);

    const bow2 = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.02, 8, 16), ribMat);
    bow2.position.set(0.055, h + 0.045, 0);
    bow2.rotation.z = -0.52;
    bow2.userData.giftIndex = index;
    group.add(bow2);

    const ringCapacity = 8;
    const ring = Math.floor(index / ringCapacity);
    const posInRing = index % ringCapacity;
    const radius = 1.48 + ring * 0.68;
    const angle = (posInRing / ringCapacity) * Math.PI * 2 + ring * 0.45;

    group.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    group.rotation.y = -angle + (index % 2 === 0 ? 0.22 : -0.22);
    group.userData = { giftIndex: index };
    return group;
}

function buildOrnament3D(gift, index, total) {
    const pal = GIFT_COLORS[gift.color] || GIFT_COLORS.gold;
    let geo;
    if (gift.ornament === 'star') geo = new THREE.OctahedronGeometry(0.125, 0);
    else if (gift.ornament === 'heart') geo = new THREE.DodecahedronGeometry(0.115, 0);
    else if (gift.ornament === 'box') geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    else geo = new THREE.SphereGeometry(0.12, 18, 18);

    const mat = new THREE.MeshStandardMaterial({
        color: pal.box,
        emissive: pal.box,
        emissiveIntensity: 0.28,
        metalness: 0.75,
        roughness: 0.18
    });
    const mesh = new THREE.Mesh(geo, mat);

    const t = (index + 0.5) / Math.max(total, 7);
    const y = 1.1 + Math.min(0.9, t) * 3.35;
    const coneRadiusAtY = Math.max(0.24, (4.72 - y) * 0.43);
    const angle = index * 2.39996;
    mesh.position.set(Math.cos(angle) * coneRadiusAtY, y, Math.sin(angle) * coneRadiusAtY);
    mesh.userData = { giftIndex: index };
    return mesh;
}

function mountAlbero3D(container, config) {
    if (!container) return null;
    container.innerHTML = '';

    const theme = TREE_THEMES[config.theme] || TREE_THEMES.emerald;
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 620;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    const isDesktopTreeDock = !!document.querySelector('.alb-tree-viewport') && window.innerWidth > 1024;
    let zoomZ = isDesktopTreeDock ? 9.4 : (window.innerWidth <= 768 ? 8.6 : 9.0);
    const camOffsetX = isDesktopTreeDock ? 0.9 : 0;
    camera.position.set(camOffsetX, 3.1, zoomZ);
    camera.lookAt(camOffsetX, 2.35, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // Warm Candlelit + Moonlight Studio Lighting
    scene.add(new THREE.AmbientLight(0xdbe4e0, 0.52));

    const warmKey = new THREE.DirectionalLight(0xffe8c2, 1.45);
    warmKey.position.set(5.5, 8.5, 6);
    scene.add(warmKey);

    const moonRim = new THREE.DirectionalLight(0x88b4d8, 0.65);
    moonRim.position.set(-6, 5.5, -5);
    scene.add(moonRim);

    const topperGlow = new THREE.PointLight(0xe6c87c, 2.4, 8.5);
    topperGlow.position.set(0, 5.2, 0.3);
    scene.add(topperGlow);

    const hearthGlow = new THREE.PointLight(0xf59e0b, 1.1, 6.5);
    hearthGlow.position.set(0, 1.0, 2.4);
    scene.add(hearthGlow);

    const world = new THREE.Group();
    scene.add(world);

    // Sculpted Snowy Plinth + Subtle Champagne Gold Rim Ring
    const ground = new THREE.Mesh(
        new THREE.CylinderGeometry(3.45, 3.7, 0.22, 64),
        new THREE.MeshStandardMaterial({ color: theme.snowTint, roughness: 0.92, metalness: 0.04 })
    );
    ground.position.y = -0.11;
    world.add(ground);

    const brassRing = new THREE.Mesh(
        new THREE.TorusGeometry(3.52, 0.025, 10, 72),
        new THREE.MeshStandardMaterial({ color: 0xe6c87c, metalness: 0.85, roughness: 0.25 })
    );
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 0.0;
    world.add(brassRing);

    // Cedar Trunk
    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.34, 1.15, 18),
        new THREE.MeshStandardMaterial({ color: 0x4a2e1b, roughness: 0.92 })
    );
    trunk.position.y = 0.56;
    world.add(trunk);

    // 7 Sculpted Layered Pine Tiers
    const tiers = [
        { r: 1.92, h: 1.25, y: 1.32 },
        { r: 1.68, h: 1.20, y: 1.92 },
        { r: 1.44, h: 1.14, y: 2.50 },
        { r: 1.18, h: 1.08, y: 3.04 },
        { r: 0.92, h: 0.98, y: 3.55 },
        { r: 0.66, h: 0.88, y: 4.02 },
        { r: 0.42, h: 0.78, y: 4.44 }
    ];
    tiers.forEach((t, idx) => {
        const cone = new THREE.Mesh(
            new THREE.ConeGeometry(t.r, t.h, 28),
            new THREE.MeshStandardMaterial({
                color: theme.foliage[idx % theme.foliage.length],
                roughness: 0.78,
                metalness: 0.04,
                flatShading: true
            })
        );
        cone.position.y = t.y;
        cone.rotation.y = idx * 0.37;
        world.add(cone);
    });

    // Golden Helical Garland Ribbon wrapping the tree
    const garlandPts = [];
    for (let i = 0; i <= 110; i++) {
        const frac = i / 110;
        const y = 0.92 + frac * 3.65;
        const rad = (4.82 - y) * 0.425;
        const a = frac * Math.PI * 10;
        garlandPts.push(new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad));
    }
    const garlandCurve = new THREE.CatmullRomCurve3(garlandPts);
    const garlandMesh = new THREE.Mesh(
        new THREE.TubeGeometry(garlandCurve, 140, 0.022, 8, false),
        new THREE.MeshStandardMaterial({ color: 0xe6c87c, metalness: 0.85, roughness: 0.22, emissive: 0xb88c32, emissiveIntensity: 0.2 })
    );
    world.add(garlandMesh);

    // Topper
    let topperMesh;
    if (config.topper === 'angel') {
        topperMesh = new THREE.Group();
        const halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.20, 0.032, 10, 28),
            new THREE.MeshStandardMaterial({ color: 0xf5e6b3, emissive: 0xe6c87c, emissiveIntensity: 0.75, metalness: 0.8, roughness: 0.2 })
        );
        halo.rotation.x = Math.PI / 2;
        halo.position.y = 0.20;
        const body = new THREE.Mesh(
            new THREE.ConeGeometry(0.18, 0.42, 16),
            new THREE.MeshStandardMaterial({ color: 0xf4efe6, emissive: 0xd4c5a9, emissiveIntensity: 0.25, roughness: 0.3 })
        );
        topperMesh.add(body, halo);
    } else if (config.topper === 'bow') {
        topperMesh = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: 0x9f2b2b, emissive: 0x5c1111, emissiveIntensity: 0.25, roughness: 0.35 });
        const l = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 10, 22), mat); l.position.x = -0.14;
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 10, 22), mat); r.position.x = 0.14;
        topperMesh.add(l, r);
    } else {
        topperMesh = buildStarMesh(0xe6c87c);
    }
    topperMesh.position.y = 5.05;
    world.add(topperMesh);

    // Warm Champagne Candle-Tone Fairy Lights
    const fairyLights = [];
    const bulbPalette = [0xfff0c2, 0xe6c87c, 0xffd78c, 0xf5efe6];
    for (let i = 0; i < 52; i++) {
        const frac = i / 52;
        const y = 0.95 + frac * 3.65;
        const rad = (4.86 - y) * 0.43;
        const a = i * 0.92;
        const col = bulbPalette[i % bulbPalette.length];
        const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, roughness: 0.2 });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), mat);
        bulb.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
        world.add(bulb);
        fairyLights.push({ mat, phase: i * 0.5 });
    }

    // Dynamic Gifts + Ornaments
    const giftsGroup = new THREE.Group();
    world.add(giftsGroup);
    let currentGifts = Array.isArray(config.gifts) ? [...config.gifts] : [];

    function rebuildGifts(list) {
        currentGifts = list;
        while (giftsGroup.children.length > 0) giftsGroup.remove(giftsGroup.children[0]);
        list.forEach((gift, idx) => {
            giftsGroup.add(buildGiftBox3D(gift, idx));
            giftsGroup.add(buildOrnament3D(gift, idx, list.length));
        });
    }
    rebuildGifts(currentGifts);

    // Gentle Atmospheric 3D Snowfall
    const snowCount = 220;
    const snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
        snowPositions[i * 3]     = (Math.random() - 0.5) * 14;
        snowPositions[i * 3 + 1] = Math.random() * 8.5;
        snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    const snowMat = new THREE.PointsMaterial({ color: 0xf4efe6, size: 0.065, transparent: true, opacity: 0.7 });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    scene.add(snowPoints);

    // Orbit Drag + Zoom + Raycaster Gift Click
    let isDragging = false;
    let pointerDownX = 0, pointerDownY = 0, lastX = 0;
    let autoRotate = true;
    let snowActive = true;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', (e) => {
        isDragging = true;
        pointerDownX = lastX = e.clientX;
        pointerDownY = e.clientY;
        renderer.domElement.style.cursor = 'grabbing';
    });
    window.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - lastX;
        lastX = e.clientX;
        world.rotation.y += dx * 0.0075;
    });
    window.addEventListener('pointerup', (e) => {
        if (!isDragging) return;
        isDragging = false;
        renderer.domElement.style.cursor = 'grab';
        if (Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) < 6) {
            const rect = renderer.domElement.getBoundingClientRect();
            pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            raycaster.setFromCamera(pointer, camera);
            const hits = raycaster.intersectObjects(giftsGroup.children, true);
            if (hits.length > 0) {
                let obj = hits[0].object;
                while (obj && obj.userData.giftIndex === undefined && obj.parent) obj = obj.parent;
                const idx = obj ? obj.userData.giftIndex : undefined;
                if (idx !== undefined && currentGifts[idx]) {
                    window.alberoOpenGift(currentGifts[idx], config.unlockIso);
                }
            }
        }
    });

    renderer.domElement.addEventListener('wheel', (e) => {
        e.preventDefault();
        zoomZ = Math.max(5.2, Math.min(12.2, zoomZ + e.deltaY * 0.004));
    }, { passive: false });

    const onResize = () => {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || 420;
        const deskDock = !!document.querySelector('.alb-tree-viewport') && window.innerWidth > 1024;
        const ox = deskDock ? 0.9 : 0;
        camera.aspect = w / h;
        camera.position.x = ox;
        camera.lookAt(ox, 2.35, 0);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = null;
    let clock = 0;
    function animate() {
        rafId = requestAnimationFrame(animate);
        clock += 0.014;
        if (autoRotate && !isDragging) world.rotation.y += 0.003;
        topperMesh.rotation.y += 0.012;
        camera.position.z += (zoomZ - camera.position.z) * 0.08;

        fairyLights.forEach(l => {
            l.mat.emissiveIntensity = 0.45 + Math.sin(clock * 2.6 + l.phase) * 0.45;
        });

        snowPoints.visible = snowActive;
        if (snowActive) {
            const arr = snowGeo.attributes.position.array;
            for (let i = 0; i < snowCount; i++) {
                arr[i * 3 + 1] -= 0.013;
                arr[i * 3] += Math.sin(clock * 0.8 + i) * 0.0022;
                if (arr[i * 3 + 1] < -0.2) arr[i * 3 + 1] = 8.2;
            }
            snowGeo.attributes.position.needsUpdate = true;
        }
        renderer.render(scene, camera);
    }
    animate();

    return {
        addGift(gift) { rebuildGifts([...currentGifts, gift]); },
        toggleSpin() { autoRotate = !autoRotate; return autoRotate; },
        toggleSnow() { snowActive = !snowActive; return snowActive; },
        destroy() { if (rafId) cancelAnimationFrame(rafId); window.removeEventListener('resize', onResize); renderer.dispose(); }
    };
}

// ============================================================================
// GLOBAL UI ACTIONS
// ============================================================================
window.alberoShowToast = function(msg) {
    const el = document.getElementById('albero-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('visible'), 2800);
};

window.alberoCopyLink = async function() {
    const url = window.location.href.split('?')[0];
    try {
        await navigator.clipboard.writeText(url);
        window.alberoShowToast('Share link copied to clipboard');
        confetti({ particleCount: 40, spread: 55, origin: { y: 0.7 }, colors: ['#E6C87C', '#F4EFE6', '#9F2B2B'] });
    } catch {
        window.alberoShowToast(url);
    }
};

window.alberoFilterTrees = function(query) {
    const q = String(query || '').trim().toLowerCase();
    document.querySelectorAll('#alb-gallery-grid .alb-tree-card').forEach(card => {
        const hay = (card.getAttribute('data-search') || card.textContent || '').toLowerCase();
        card.style.display = (!q || hay.includes(q)) ? '' : 'none';
    });
};

window.alberoToggleSpin = function(btn) {
    if (!activeTreeController) return;
    if (btn) btn.classList.toggle('active', activeTreeController.toggleSpin());
};

window.alberoToggleSnow = function(btn) {
    if (!activeTreeController) return;
    if (btn) btn.classList.toggle('active', activeTreeController.toggleSnow());
};

window.alberoOpenGift = function(gift, unlockIso) {
    const modal = document.getElementById('gift-reader-modal');
    if (!modal || !gift) return;
    const unlocked = isUnlockedNow(unlockIso);

    const senderEl = document.getElementById('gift-reader-sender');
    const badgeEl  = document.getElementById('gift-reader-badge');
    const bodyEl   = document.getElementById('gift-reader-body');
    const sealEl   = document.getElementById('gift-reader-seal');

    if (senderEl) senderEl.textContent = `From ${gift.senderName}`;
    if (badgeEl)  badgeEl.textContent = `${gift.color} · ${gift.ornament}`;

    if (unlocked) {
        if (sealEl) sealEl.style.display = 'none';
        if (bodyEl) { bodyEl.style.display = 'block'; bodyEl.textContent = gift.message; }
        confetti({ particleCount: 65, spread: 70, origin: { y: 0.6 }, colors: ['#E6C87C', '#F4EFE6', '#9F2B2B'] });
    } else {
        if (sealEl) sealEl.style.display = 'flex';
        if (bodyEl) bodyEl.style.display = 'none';
    }
    modal.classList.add('open');
};

window.alberoCloseGiftModal = function() {
    const modal = document.getElementById('gift-reader-modal');
    if (modal) modal.classList.remove('open');
};

window.alberoCreateTree = async function(e) {
    e.preventDefault();
    const form = e.target;
    const btn = form.querySelector('button[type="submit"]');
    const errEl = document.getElementById('create-tree-error');
    if (errEl) errEl.textContent = '';
    if (btn) { btn.disabled = true; btn.textContent = 'Planting Your Tree...'; }

    const fd = new FormData(form);
    const payload = {
        ownerName: fd.get('ownerName') || '',
        title: fd.get('title') || '',
        theme: fd.get('theme') || 'emerald',
        topper: fd.get('topper') || 'star',
        welcomeMessage: fd.get('welcomeMessage') || ''
    };

    try {
        const res = await fetch('/api/trees', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok && data.ok && data.tree && data.tree.slug) {
            confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 }, colors: ['#E6C87C', '#F4EFE6', '#9F2B2B'] });
            setTimeout(() => { window.location.href = `/tree/${data.tree.slug}`; }, 320);
        } else {
            if (errEl) errEl.textContent = data.error || 'Could not create tree.';
            if (btn) { btn.disabled = false; btn.textContent = 'Create My 3D Tree'; }
        }
    } catch {
        if (errEl) errEl.textContent = 'Network error connecting to server.';
        if (btn) { btn.disabled = false; btn.textContent = 'Create My 3D Tree'; }
    }
};

window.alberoAddGift = async function(e, slug, unlockIso) {
    e.preventDefault();
    const form = e.target;
    const btn = form.querySelector('button[type="submit"]');
    const errEl = document.getElementById('add-gift-error');
    if (errEl) errEl.textContent = '';
    if (btn) { btn.disabled = true; btn.textContent = 'Wrapping Gift...'; }

    const fd = new FormData(form);
    const payload = {
        senderName: fd.get('senderName') || '',
        message: fd.get('message') || '',
        color: fd.get('color') || 'ruby',
        ornament: fd.get('ornament') || 'box'
    };

    try {
        const res = await fetch(`/api/trees/${encodeURIComponent(slug)}/gifts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok && data.ok && data.gift) {
            if (activeTreeController) activeTreeController.addGift(data.gift);

            const countBadge = document.getElementById('albero-gift-count');
            if (countBadge) countBadge.textContent = `${data.giftCount} ${data.giftCount === 1 ? 'Gift' : 'Gifts'}`;

            const listEl = document.getElementById('albero-gift-list');
            const emptyNote = document.getElementById('albero-no-gifts');
            if (emptyNote) emptyNote.remove();
            if (listEl) {
                const pal = GIFT_COLORS[data.gift.color] || GIFT_COLORS.ruby;
                const item = document.createElement('button');
                item.type = 'button';
                item.className = 'alb-gift-row';
                item.innerHTML = `<span class="alb-gift-swatch" style="background:${pal.hex}; color:${pal.hex};"></span><span class="alb-gift-info"><strong></strong><small>${data.gift.ornament} · Click to open</small></span><span class="alb-seal-tag">${isUnlockedNow(unlockIso) ? 'Open' : '22:00'}</span>`;
                item.querySelector('strong').textContent = data.gift.senderName;
                item.onclick = () => window.alberoOpenGift(data.gift, unlockIso);
                listEl.appendChild(item);
            }

            form.reset();
            const shell = document.querySelector('[nova-signals]');
            if (shell && shell._novaSignals) {
                shell._novaSignals.addGiftOpen = false;
                window._novaRenderSignals(shell);
            }

            confetti({ particleCount: 85, spread: 70, origin: { y: 0.65 }, colors: ['#E6C87C', '#F4EFE6', '#9F2B2B'] });
            window.alberoShowToast(`Gift from ${data.gift.senderName} placed beneath the tree`);
        } else {
            if (errEl) errEl.textContent = data.error || 'Could not add gift.';
        }
    } catch {
        if (errEl) errEl.textContent = 'Network error saving gift.';
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Place Gift Beneath Tree'; }
    }
};

function startCountdown(el, unlockIso) {
    if (!el) return;
    const targetMs = Date.parse(unlockIso || '2026-12-25T22:00:00+05:30');
    function tick() {
        if (isUnlockedNow(unlockIso)) {
            el.textContent = 'Unlocked · Click any 3D gift';
            el.classList.add('unlocked');
            return;
        }
        const diff = Math.max(0, targetMs - Date.now());
        const hrs = String(Math.floor(diff / 3600000)).padStart(2, '0');
        const mins = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
        const secs = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
        el.textContent = `Dec 25 · 10 PM · ${hrs}:${mins}:${secs}`;
    }
    tick();
    setInterval(tick, 1000);
}

function initAlberoPage() {
    // Sync share URL text with actual deployed origin (works on Render/Railway/Fly/localhost)
    const shareSpan = document.getElementById('albero-share-url');
    if (shareSpan && shareSpan.dataset.slug) {
        shareSpan.textContent = `${window.location.origin}/tree/${shareSpan.dataset.slug}`;
    }

    const stage = document.getElementById('albero-3d-stage');
    if (stage) {
        const dataEl = document.getElementById('albero-tree-data');
        let config = { theme: 'emerald', topper: 'star', unlockIso: '2026-12-25T22:00:00+05:30', gifts: [] };
        if (dataEl) {
            try { config = JSON.parse(dataEl.textContent || '{}'); } catch (e) { console.error('Bad tree JSON:', e); }
        }
        activeTreeController = mountAlbero3D(stage, config);

        document.querySelectorAll('[data-gift-index]').forEach(btn => {
            const idx = Number(btn.getAttribute('data-gift-index'));
            btn.addEventListener('click', () => {
                if (config.gifts && config.gifts[idx]) {
                    window.alberoOpenGift(config.gifts[idx], config.unlockIso);
                }
            });
        });

        const cdEl = document.getElementById('albero-countdown');
        startCountdown(cdEl, config.unlockIso);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAlberoPage);
} else {
    initAlberoPage();
}
