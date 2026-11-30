// Studio Kustomisasi Karakter 3D (tombol C / Layar Judul / Menu Jeda).
// Menampilkan pratinjau 3D interaktif (putar 360°, pose, Si Jalu) + tab penampilan, motor, atribut, dan bakat.
import * as THREE from 'three';
import { person, animatePerson, sit, motorbike } from '../world/models.js';
import { h } from './ui.js';
import {
  SKIN_TONES, HAIR_STYLES, HAIR_COLORS, FACIAL_HAIRS, EYEWEARS, BUILDS,
  OUTFIT_STYLES, SHIRT_COLORS, ACCENT_COLORS, PANTS_COLORS,
  SARONG_STYLES, SARONG_COLORS, SHOE_COLORS, HATS, HAT_COLORS,
  BACK_ITEMS, BACK_COLORS, NECK_ITEMS, PONCHO_COLORS,
  BIKE_COLORS, BIKE_ACCENTS, BIKE_SEAT_COLORS, BIKE_EXTRAS, BOAT_COLORS,
  STAT_DEFS, TRAITS, PRESETS, MAX_TRAITS, MAX_WARDROBE, MIN_STAT, MAX_STAT, MAX_NAME_LENGTH,
  defaultCharacter, normalizeCharacter, cloneCharacter, applyPreset, randomizeCharacter,
  personOptions, motorbikeOptions, characterMods, summarizeEffects, statBudget, totalStats, hatDefaultHex,
} from '../game/character.js';

const TABS = [
  ['preset', 'Profil & Preset'],
  ['wajah', 'Wajah & Tubuh'],
  ['busana', 'Busana & Adat'],
  ['aksesori', 'Kepala & Aksesori'],
  ['motor', 'Si Jalu & Perahu'],
  ['atribut', 'Atribut & Bakat'],
];

const VIEWS = [
  ['tubuh', 'Tubuh'],
  ['wajah', 'Wajah'],
  ['jalu', 'Si Jalu'],
];

const POSES = [
  ['berdiri', 'Berdiri'],
  ['jalan', 'Jalan'],
  ['sapa', 'Sapa'],
  ['motor', 'Naik Motor'],
];

// Mengisolasi material pratinjau agar tidak terpengaruh hujan/kabut/malam dari dunia utama.
function toStudioMesh(root, studioVertexMat, ownedGeos, ownedMats) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry = o.geometry.clone();
    ownedGeos.push(o.geometry);
    if (o.geometry.attributes.color) {
      o.material = studioVertexMat;
    } else {
      const m = new THREE.MeshLambertMaterial({ color: o.material?.color?.clone() || 0x5a241c, flatShading: true });
      ownedMats.push(m);
      o.material = m;
    }
    o.castShadow = false;
    o.receiveShadow = false;
  });
  return root;
}

function createPreviewStage(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(290, 262, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 290 / 262, 0.1, 40);

  const hemi = new THREE.HemisphereLight(0xfff4dc, 0x6b3a24, 1.35);
  const key = new THREE.DirectionalLight(0xfff1d2, 1.65);
  key.position.set(3.2, 5.2, 4.2);
  const rim = new THREE.DirectionalLight(0xffcb66, 0.65);
  rim.position.set(-3.4, 3.0, -3.2);
  scene.add(hemi, key, rim);

  // Panggung bundar beraksen emas kain tapis.
  const baseGeo = new THREE.CylinderGeometry(1.18, 1.28, 0.14, 28);
  const baseMat = new THREE.MeshLambertMaterial({ color: 0x4c1112, flatShading: true });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = -0.07;
  const ringGeo = new THREE.TorusGeometry(1.2, 0.04, 8, 36);
  const ringMat = new THREE.MeshLambertMaterial({ color: 0xf2b928, flatShading: true });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.01;
  scene.add(base, ring);

  const stage = new THREE.Group();
  scene.add(stage);

  const studioVertexMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  let ownedGeos = [];
  let ownedMats = [];
  let charMesh = null;
  let bikeMesh = null;
  let lastVisualSig = '';
  let view = 'tubuh';
  let pose = 'berdiri';
  let yaw = 0.35;
  let autoSpin = true;
  let dragging = false;
  let lastX = 0;
  let raf = 0;
  let lastT = performance.now();
  let tAcc = 0;

  const clearModels = () => {
    if (charMesh) stage.remove(charMesh);
    if (bikeMesh) stage.remove(bikeMesh);
    ownedGeos.forEach((g) => g.dispose());
    ownedMats.forEach((m) => m.dispose());
    ownedGeos = [];
    ownedMats = [];
    charMesh = null;
    bikeMesh = null;
  };

  const updateModels = (char) => {
    const sig = JSON.stringify([char.look, char.bike]);
    if (sig === lastVisualSig && charMesh && bikeMesh) return;
    lastVisualSig = sig;
    clearModels();
    charMesh = toStudioMesh(person(personOptions(char)), studioVertexMat, ownedGeos, ownedMats);
    const bo = motorbikeOptions(char);
    bikeMesh = toStudioMesh(motorbike(bo.color, { accent: bo.accent, seatColor: bo.seatColor, extra: bo.extra }), studioVertexMat, ownedGeos, ownedMats);
    stage.add(charMesh, bikeMesh);
    layout();
  };

  const layout = () => {
    if (!charMesh || !bikeMesh) return;
    const showBike = pose === 'motor' || view === 'jalu';
    bikeMesh.visible = showBike;
    charMesh.visible = true;
    charMesh.rotation.set(0, 0, 0);
    bikeMesh.rotation.set(0, 0, 0);
    if (pose === 'motor') {
      bikeMesh.position.set(0, 0, 0);
      charMesh.position.set(0, 0.24, -0.24);
      sit(charMesh);
    } else if (view === 'jalu') {
      bikeMesh.position.set(0.38, 0, -0.06);
      bikeMesh.rotation.y = -0.35;
      charMesh.position.set(-0.56, 0, 0.14);
      charMesh.rotation.y = 0.18;
    } else {
      charMesh.position.set(0, 0, 0);
    }
    base.scale.setScalar(showBike ? 1.28 : 1);
    ring.scale.setScalar(showBike ? 1.28 : 1);
  };

  const setView = (next) => {
    view = next;
    if (next === 'wajah' && pose === 'motor') pose = 'berdiri';
    layout();
  };

  const setPose = (next) => {
    pose = next;
    if (next === 'motor' && view === 'wajah') view = 'jalu';
    layout();
  };

  const onDown = (e) => {
    dragging = true;
    autoSpin = false;
    lastX = e.clientX;
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    yaw += dx * 0.012;
  };
  const onUp = () => { dragging = false; };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  const camTarget = new THREE.Vector3();
  const camGoal = new THREE.Vector3();
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    tAcc += dt;

    if (autoSpin) yaw += dt * 0.42;
    stage.rotation.y = yaw;

    if (charMesh) {
      const u = charMesh.userData;
      u.arms[0].rotation.z = 0;
      u.arms[1].rotation.z = 0;
      u.head.rotation.y = 0;
      if (pose === 'motor') {
        sit(charMesh);
        for (const w of bikeMesh?.userData.wheels || []) w.rotation.x += dt * 4.5;
        bikeMesh.position.y = Math.sin(tAcc * 14) * 0.008;
        charMesh.position.y = 0.24 + Math.sin(tAcc * 14) * 0.008;
      } else if (pose === 'jalan') {
        animatePerson(charMesh, dt, 4.6);
      } else if (pose === 'sapa') {
        animatePerson(charMesh, dt, 0);
        u.arms[0].rotation.x = 0;
        u.arms[0].rotation.z = -2.45 + Math.sin(tAcc * 11) * 0.32;
        u.head.rotation.y = Math.sin(tAcc * 3) * 0.14;
      } else {
        animatePerson(charMesh, dt, 0);
      }
    }

    if (view === 'wajah') {
      camGoal.set(0, 1.56, 2.05);
      camTarget.set(0, 1.46, 0);
    } else if (view === 'jalu' || pose === 'motor') {
      camGoal.set(0, 1.62, 4.3);
      camTarget.set(0, 0.88, 0);
    } else {
      camGoal.set(0, 1.38, 3.6);
      camTarget.set(0, 0.94, 0);
    }
    camera.position.lerp(camGoal, 1 - Math.exp(-9 * dt));
    camera.lookAt(camTarget);
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(tick);

  return {
    updateModels,
    setView,
    setPose,
    getView: () => view,
    getPose: () => pose,
    toggleSpin: () => { autoSpin = !autoSpin; return autoSpin; },
    isSpinning: () => autoSpin,
    dispose() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      clearModels();
      baseGeo.dispose();
      baseMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      studioVertexMat.dispose();
      renderer.dispose();
    },
  };
}

function statEffectText(id, val) {
  const d = val - 3;
  const s = (n, suffix = '%') => `${n >= 0 ? '+' : ''}${Math.round(n)}${suffix}`;
  switch (id) {
    case 'agility': return `Lari ${s(d * 8)}, lompat ${s(d * 7)}, bangkit lebih sigap ${s(d * 10)}`;
    case 'riding': return `Tenaga ${s(d * 5.5)}, cengkeram ${s(d * 6)}, stabilitas ${s(d * 12)}`;
    case 'mechanic': return `Awet ban ${s(d * 13)}, irit bensin ${s(d * 11)}, hemat tambal ${s(d * 7)}`;
    case 'charisma': return `Hemat jajan ${s(d * 6)}, akrab ${val >= 4 ? '+1 ekstra' : 'normal'}, rep ${s(d * 4, '')}`;
    case 'luck': return `Radius pungut ${s(d * 16)}, koin ${s(d * 75, ' Rp')}, buff ${s(d * 15)}`;
    default: return '';
  }
}

export function buildCustomizer({ state, onApply, onClose, onWardrobeChange } = {}) {
  let draft = cloneCharacter(state?.character, state);
  const initialSnapshot = cloneCharacter(draft, state);
  const budget = statBudget(state);
  let tab = 'preset';
  let presetWithBuild = true;
  let statusMsg = '';

  const root = h('div', { class: 'cc-root' });

  // Kolom kiri: Pratinjau 3D + kontrol kamera/pose + ringkasan + slot gaya.
  const canvas = h('canvas', { class: 'cc-canvas', width: 290, height: 262, title: 'Seret untuk memutar karakter 360°' });
  const preview = createPreviewStage(canvas);
  const viewRow = h('div', { class: 'cc-mini-row' });
  const poseRow = h('div', { class: 'cc-mini-row' });
  const summaryBox = h('div', { class: 'cc-effects' });
  const wardrobeBox = h('div', { class: 'cc-wardrobe' });
  const statusNote = h('p', { class: 'cc-status' });

  const left = h('div', { class: 'cc-left' },
    h('div', { class: 'cc-stage-wrap' },
      preview ? canvas : h('div', { class: 'cc-fallback' }, 'Pratinjau 3D tidak tersedia'),
      h('span', { class: 'cc-drag-hint' }, 'Geser untuk putar 360°'),
    ),
    viewRow,
    poseRow,
    h('div', { class: 'cc-quick' },
      h('button', {
        type: 'button',
        onclick: () => {
          draft = randomizeCharacter(draft, { state, includeBuild: false });
          statusMsg = 'Penampilan & Si Jalu diacak!';
          refresh();
        },
      }, 'Acak Gaya'),
      h('button', {
        type: 'button',
        onclick: () => {
          draft = randomizeCharacter(draft, { state, includeBuild: true });
          statusMsg = 'Gaya, atribut, dan bakat diacak!';
          refresh();
        },
      }, 'Acak Semua'),
      h('button', {
        type: 'button',
        onclick: () => {
          draft = defaultCharacter();
          statusMsg = 'Kembali ke setelan awal.';
          refresh();
        },
      }, 'Reset'),
    ),
    summaryBox,
    wardrobeBox,
    statusNote,
  );

  // Kolom kanan: Tab + isi editor + footer aksi.
  const tabsNode = h('div', { class: 'kb-tabs cc-tabs', role: 'tablist' });
  const bodyNode = h('div', { class: 'cc-body' });
  const footer = h('div', { class: 'cc-footer' },
    h('button', {
      type: 'button',
      onclick: () => {
        draft = cloneCharacter(initialSnapshot, state);
        onApply?.(draft, { silent: true });
        onClose?.();
      },
    }, 'Batal'),
    h('button', {
      type: 'button',
      class: 'big',
      onclick: () => {
        onApply?.(normalizeCharacter(draft, state));
        onClose?.();
      },
    }, 'Simpan & Pakai'),
  );
  const right = h('div', { class: 'cc-right' }, tabsNode, bodyNode, footer);
  root.append(left, right);

  // ---------- Komponen pembantu ----------
  const pillGroup = (label, items, activeId, onPick) => h('div', { class: 'cc-group' },
    h('label', { class: 'cc-label' }, label),
    h('div', { class: 'cc-pills' }, items.map((it) => h('button', {
      type: 'button',
      class: activeId === it.id ? 'kb-pill active' : 'kb-pill',
      onclick: () => {
        draft.preset = null;
        onPick(it.id, it);
        refresh();
      },
    }, it.name))),
  );

  const colorGroup = (label, palette, activeHex, onPick) => {
    const current = (activeHex || '#c8322b').toLowerCase();
    const picker = h('input', {
      type: 'color',
      class: 'cc-color-input',
      value: current,
      title: 'Pilih warna bebas',
      oninput: (e) => {
        draft.preset = null;
        onPick(e.target.value);
        syncPreviewAndSummary();
      },
      onchange: (e) => {
        draft.preset = null;
        onPick(e.target.value);
        refresh();
      },
    });
    return h('div', { class: 'cc-group' },
      h('label', { class: 'cc-label' }, label),
      h('div', { class: 'cc-swatches' },
        palette.map((c) => h('button', {
          type: 'button',
          class: current === c.hex.toLowerCase() ? 'cc-swatch active' : 'cc-swatch',
          style: `background:${c.hex}`,
          title: c.name,
          'aria-label': c.name,
          onclick: () => {
            draft.preset = null;
            onPick(c.hex);
            refresh();
          },
        })),
        h('label', { class: 'cc-swatch-custom', title: 'Warna bebas' }, picker, h('span', {}, 'Bebas')),
      ),
    );
  };

  // ---------- Render tiap tab ----------
  function renderPresetTab() {
    const nameInput = h('input', {
      type: 'text',
      class: 'kb-search cc-name-input',
      maxlength: MAX_NAME_LENGTH,
      value: draft.name,
      placeholder: 'Nama karaktermu...',
      oninput: (e) => {
        draft.name = e.target.value.slice(0, MAX_NAME_LENGTH);
        onApply?.(normalizeCharacter(draft, state), { silent: true });
      },
    });
    const buildCheck = h('input', {
      type: 'checkbox',
      checked: presetWithBuild,
      onchange: (e) => { presetWithBuild = e.target.checked; },
    });

    return h('div', { class: 'cc-sec' },
      h('div', { class: 'cc-group' },
        h('label', { class: 'cc-label' }, 'Nama Panggilan Karakter'),
        nameInput,
        h('small', { class: 'cc-help' }, 'Tampil di papan dialog dan profil. Kosongkan untuk memakai "Kamu".'),
      ),
      h('label', { class: 'cc-check' }, buildCheck, ' Ikut terapkan atribut & bakat saat memilih preset'),
      h('div', { class: 'cc-presets' }, PRESETS.map((p) => h('button', {
        type: 'button',
        class: draft.preset === p.id ? 'cc-preset active' : 'cc-preset',
        onclick: () => {
          draft = applyPreset(draft, p.id, { includeBuild: presetWithBuild, state });
          statusMsg = `Preset "${p.name}" diterapkan.`;
          refresh();
        },
      },
        h('b', {}, p.name),
        h('p', {}, p.desc),
        h('div', { class: 'cc-preset-tags' },
          p.traits.map((tid) => h('span', {}, TRAITS.find((t) => t.id === tid)?.name || tid)),
        ),
      ))),
    );
  }

  function renderWajahTab() {
    const heightCm = Math.round(draft.look.scale * 170);
    const scaleOut = h('span', { class: 'cc-val' }, `${(heightCm / 100).toFixed(2).replace('.', ',')} m`);
    const slider = h('input', {
      type: 'range',
      min: 0.86,
      max: 1.12,
      step: 0.02,
      value: draft.look.scale,
      class: 'cc-range',
      oninput: (e) => {
        draft.preset = null;
        draft.look.scale = Number(e.target.value);
        scaleOut.textContent = `${((draft.look.scale * 170) / 100).toFixed(2).replace('.', ',')} m`;
        syncPreviewAndSummary();
      },
    });
    return h('div', { class: 'cc-sec' },
      pillGroup('Postur Tubuh', BUILDS, draft.look.build, (id) => { draft.look.build = id; }),
      h('div', { class: 'cc-group' },
        h('div', { class: 'cc-label-row' }, h('label', { class: 'cc-label' }, 'Tinggi Badan'), scaleOut),
        slider,
      ),
      colorGroup('Warna Kulit', SKIN_TONES, draft.look.skin, (hex) => { draft.look.skin = hex; }),
      pillGroup('Gaya Rambut', HAIR_STYLES, draft.look.hairStyle, (id) => { draft.look.hairStyle = id; }),
      colorGroup('Warna Rambut', HAIR_COLORS, draft.look.hairColor, (hex) => { draft.look.hairColor = hex; }),
      pillGroup('Kumis & Jenggot', FACIAL_HAIRS, draft.look.facialHair, (id) => { draft.look.facialHair = id; }),
      pillGroup('Kacamata', EYEWEARS, draft.look.eyewear, (id) => { draft.look.eyewear = id; }),
    );
  }

  function renderBusanaTab() {
    return h('div', { class: 'cc-sec' },
      pillGroup('Model Busana & Adat', OUTFIT_STYLES, draft.look.outfitStyle, (id) => { draft.look.outfitStyle = id; }),
      colorGroup('Warna Utama Atasan', SHIRT_COLORS, draft.look.shirtColor, (hex) => { draft.look.shirtColor = hex; }),
      colorGroup('Warna Aksen / Benang Motif', ACCENT_COLORS, draft.look.accentColor, (hex) => { draft.look.accentColor = hex; }),
      colorGroup('Warna Celana', PANTS_COLORS, draft.look.pantsColor, (hex) => { draft.look.pantsColor = hex; }),
      pillGroup('Kain Pinggang / Sabuk', SARONG_STYLES, draft.look.sarongStyle, (id) => { draft.look.sarongStyle = id; }),
      draft.look.sarongStyle !== 'tanpa' && colorGroup('Warna Kain / Sabuk', SARONG_COLORS, draft.look.sarongColor, (hex) => { draft.look.sarongColor = hex; }),
      colorGroup('Warna Sepatu / Alas Kaki', SHOE_COLORS, draft.look.shoeColor, (hex) => { draft.look.shoeColor = hex; }),
    );
  }

  function renderAksesoriTab() {
    return h('div', { class: 'cc-sec' },
      pillGroup('Penutup Kepala', HATS, draft.look.hat, (id) => {
        draft.look.hat = id;
        if (id) draft.look.hatColor = hatDefaultHex(id);
      }),
      draft.look.hat && colorGroup('Warna Penutup Kepala', HAT_COLORS, draft.look.hatColor, (hex) => { draft.look.hatColor = hex; }),
      pillGroup('Aksesori Punggung & Bahu', BACK_ITEMS, draft.look.back, (id) => { draft.look.back = id; }),
      draft.look.back !== 'tanpa' && colorGroup('Warna Aksesori Punggung', BACK_COLORS, draft.look.backColor, (hex) => { draft.look.backColor = hex; }),
      pillGroup('Aksesori Leher & Dada', NECK_ITEMS, draft.look.neck, (id) => { draft.look.neck = id; }),
      colorGroup('Warna Jas Hujan Ponco (saat hujan)', PONCHO_COLORS, draft.look.ponchoColor, (hex) => { draft.look.ponchoColor = hex; }),
    );
  }

  function renderMotorTab() {
    return h('div', { class: 'cc-sec' },
      h('p', { class: 'cc-help' }, 'Ubah tampilan Si Jalu (motor pusaka keluarga) dan warna perahu jukung untuk menjelajah Lampung.'),
      colorGroup('Warna Bodi Si Jalu', BIKE_COLORS, draft.bike.color, (hex) => { draft.bike.color = hex; }),
      colorGroup('Warna Strip & Aksen Motor', BIKE_ACCENTS, draft.bike.accent, (hex) => { draft.bike.accent = hex; }),
      colorGroup('Warna Jok Si Jalu', BIKE_SEAT_COLORS, draft.bike.seatColor, (hex) => { draft.bike.seatColor = hex; }),
      pillGroup('Aksesori Si Jalu', BIKE_EXTRAS, draft.bike.extra, (id) => { draft.bike.extra = id; }),
      colorGroup('Warna Perahu Jukung', BOAT_COLORS, draft.bike.boatColor, (hex) => { draft.bike.boatColor = hex; }),
    );
  }

  function renderAtributTab() {
    const spent = totalStats(draft.stats);
    const leftPts = budget - spent;
    return h('div', { class: 'cc-sec' },
      h('div', { class: 'cc-points-bar' },
        h('div', {},
          h('b', {}, `Poin Atribut Tersisa: ${leftPts}`),
          h('small', {}, `Total terpakai ${spent}/${budget} · Poin bonus bertambah dari misi, pantun, & kuis Pustaka.`),
        ),
        h('button', {
          type: 'button',
          class: 'kb-pill',
          onclick: () => {
            for (const d of STAT_DEFS) draft.stats[d.id] = MIN_STAT;
            statusMsg = 'Semua poin atribut dikembalikan ke cadangan.';
            refresh();
          },
        }, 'Kosongkan Poin'),
      ),
      h('div', { class: 'cc-stats-list' }, STAT_DEFS.map((st) => {
        const val = draft.stats[st.id];
        return h('div', { class: 'cc-stat-row' },
          h('div', { class: 'cc-stat-info' },
            h('div', { class: 'cc-stat-head' }, h('b', {}, st.name), h('span', {}, st.short)),
            h('small', {}, statEffectText(st.id, val)),
          ),
          h('div', { class: 'cc-stat-ctrl' },
            h('button', {
              type: 'button',
              class: 'cc-step',
              disabled: val <= MIN_STAT,
              'aria-label': `Kurangi ${st.name}`,
              onclick: () => {
                if (draft.stats[st.id] > MIN_STAT) {
                  draft.stats[st.id]--;
                  draft.preset = null;
                  refresh();
                }
              },
            }, '−'),
            h('div', { class: 'cc-pips', 'aria-label': `${val} dari ${MAX_STAT}` },
              Array.from({ length: MAX_STAT }, (_, i) => h('i', { class: i < val ? 'on' : '' })),
            ),
            h('button', {
              type: 'button',
              class: 'cc-step',
              disabled: val >= MAX_STAT || leftPts <= 0,
              'aria-label': `Tambah ${st.name}`,
              onclick: () => {
                if (draft.stats[st.id] < MAX_STAT && leftPts > 0) {
                  draft.stats[st.id]++;
                  draft.preset = null;
                  refresh();
                }
              },
            }, '+'),
          ),
        );
      })),
      h('div', { class: 'cc-group' },
        h('div', { class: 'cc-label-row' },
          h('label', { class: 'cc-label' }, `Bakat Khas Lampung (${draft.traits.length}/${MAX_TRAITS})`),
          h('small', { class: 'cc-help' }, 'Pilih hingga 2 bakat unik'),
        ),
        h('div', { class: 'cc-traits' }, TRAITS.map((tr) => {
          const active = draft.traits.includes(tr.id);
          return h('button', {
            type: 'button',
            class: active ? 'cc-trait active' : 'cc-trait',
            onclick: () => {
              draft.preset = null;
              if (active) {
                draft.traits = draft.traits.filter((x) => x !== tr.id);
              } else {
                const next = [...draft.traits];
                if (next.length >= MAX_TRAITS) next.shift();
                next.push(tr.id);
                draft.traits = next;
              }
              refresh();
            },
          },
            h('div', { class: 'cc-trait-head' }, h('b', {}, tr.name), h('span', {}, tr.tag)),
            h('p', {}, tr.desc),
          );
        })),
      ),
    );
  }

  function renderWardrobe() {
    const slots = state?.wardrobe || [];
    wardrobeBox.replaceChildren(
      h('div', { class: 'cc-wardrobe-head' }, h('span', {}, 'Slot Gaya Tersimpan')),
      h('div', { class: 'cc-wardrobe-grid' }, Array.from({ length: MAX_WARDROBE }, (_, i) => {
        const saved = slots[i];
        return h('div', { class: 'cc-slot' },
          h('button', {
            type: 'button',
            class: saved ? 'cc-slot-load' : 'cc-slot-load empty',
            disabled: !saved,
            onclick: () => {
              if (!saved) return;
              draft = cloneCharacter(saved.character, state);
              statusMsg = `Slot ${i + 1} (${saved.label}) dimuat.`;
              refresh();
            },
          }, saved ? `${i + 1}. ${saved.label}` : `Slot ${i + 1} kosong`),
          h('button', {
            type: 'button',
            class: 'cc-slot-save',
            title: `Simpan gaya sekarang ke Slot ${i + 1}`,
            onclick: () => {
              if (!state) return;
              state.wardrobe ||= [];
              const presetName = PRESETS.find((p) => p.id === draft.preset)?.name;
              const label = draft.name !== 'Kamu' ? draft.name : presetName || `Gaya ${i + 1}`;
              state.wardrobe[i] = { label: label.slice(0, 14), character: cloneCharacter(draft, state) };
              onWardrobeChange?.();
              statusMsg = `Disimpan ke Slot ${i + 1}!`;
              refresh();
            },
          }, 'Simpan'),
        );
      })),
    );
  }

  function syncPreviewAndSummary() {
    const clean = normalizeCharacter(draft, state);
    preview?.updateModels(clean);
    summaryBox.replaceChildren(
      ...summarizeEffects(clean).map((e) => h('div', { class: 'cc-eff' }, h('small', {}, e.label), h('b', {}, e.value))),
    );
    onApply?.(clean, { silent: true });
  }

  function renderControls() {
    const curView = preview?.getView() || 'tubuh';
    const curPose = preview?.getPose() || 'berdiri';
    viewRow.replaceChildren(
      ...VIEWS.map(([id, label]) => h('button', {
        type: 'button',
        class: curView === id ? 'cc-mini active' : 'cc-mini',
        onclick: () => { preview?.setView(id); renderControls(); },
      }, label)),
      h('button', {
        type: 'button',
        class: preview?.isSpinning() ? 'cc-mini active' : 'cc-mini',
        onclick: () => { preview?.toggleSpin(); renderControls(); },
      }, 'Putar'),
    );
    poseRow.replaceChildren(
      ...POSES.map(([id, label]) => h('button', {
        type: 'button',
        class: curPose === id ? 'cc-mini active' : 'cc-mini',
        onclick: () => { preview?.setPose(id); renderControls(); },
      }, label)),
    );
  }

  function refresh() {
    tabsNode.replaceChildren(...TABS.map(([id, label]) => h('button', {
      type: 'button',
      role: 'tab',
      'aria-selected': String(tab === id),
      class: tab === id ? 'kb-tab active' : 'kb-tab',
      onclick: () => {
        tab = id;
        if (id === 'motor') preview?.setView('jalu');
        else if (id === 'wajah') preview?.setView('wajah');
        else if (preview?.getView() === 'wajah') preview?.setView('tubuh');
        refresh();
      },
    }, label)));

    let content;
    if (tab === 'preset') content = renderPresetTab();
    else if (tab === 'wajah') content = renderWajahTab();
    else if (tab === 'busana') content = renderBusanaTab();
    else if (tab === 'aksesori') content = renderAksesoriTab();
    else if (tab === 'motor') content = renderMotorTab();
    else content = renderAtributTab();
    bodyNode.replaceChildren(content);

    renderControls();
    renderWardrobe();
    statusNote.textContent = statusMsg;
    syncPreviewAndSummary();
  }

  refresh();
  return {
    node: root,
    dispose: () => preview?.dispose(),
  };
}
