// Ensiklopedia interaktif "Pustaka Lampung" (tombol L) berbasis Knowledge Base.
import { h } from './ui.js';
import {
  LAMPUNG_OVERVIEW, PIIL_PESENGGIRI, ADAT_COMPARISON, DEMOGRAPHY_ETHNICS,
  CULTURAL_HERITAGE, LAMPUNG_DICTIONARY, AKSARA_LAMPUNG, SEASONS_KB,
  CLIMATE_ZONES, GEOGRAPHY_KB, ENVIRONMENT_KB, ECONOMY_KB, REGIONS_KB,
  PLACE_KB, TOURISM_KB, CULINARY_KB, QUIZ_QUESTIONS,
  regionById, placeProfile, searchRegions, searchDictionary,
} from '../data/lampung-kb.js';

const TABS = [
  ['ringkasan', 'Ringkasan'],
  ['wilayah', '15 Wilayah'],
  ['geografi', 'Geografi & Alam'],
  ['musim', 'Musim & Cuaca'],
  ['adat', 'Adat & Bahasa'],
  ['wisata', 'Wisata & Ekonomi'],
  ['kuis', 'Kuis Lampung'],
];

const TOURISM_CATS = [
  ['semua', 'Semua'],
  ['bahari', 'Bahari'],
  ['alam', 'Alam & Konservasi'],
  ['budaya', 'Budaya & Sejarah'],
  ['kota', 'Kota & Kreatif'],
];

const REGION_FILTERS = [
  ['semua', 'Semua (15)'],
  ['game', 'Di Peta Game'],
  ['saibatin', 'Saibatin'],
  ['pepadun', 'Pepadun'],
];

function tags(items) {
  return h('div', { class: 'kb-tags' }, items.map((t) => h('span', { class: 'kb-tag' }, t)));
}

export function buildPustaka({ state, onQuizReward, onClose, initialTab = 'ringkasan', initialRegionId = null, initialPlaceId = null } = {}) {
  const visited = new Set(state?.visited || []);
  const quizSolved = new Set(state?.quizSolved || []);
  const activeSeason = state?.settings?.season || 'pancaroba';

  let tab = initialTab;
  let regionFilter = 'semua';
  let regionQuery = '';
  let selectedRegionId = initialRegionId || (initialPlaceId ? PLACE_KB[initialPlaceId]?.regionId : null) || REGIONS_KB[0].id;
  let dictQuery = '';
  let tourismCat = 'semua';
  let quizIndex = Math.max(0, QUIZ_QUESTIONS.findIndex((q) => !quizSolved.has(q.id)));
  if (quizIndex < 0) quizIndex = 0;
  let quizPick = null;

  if (initialRegionId || initialPlaceId) tab = 'wilayah';

  const root = h('div', { class: 'kb-root' });
  const nav = h('div', { class: 'kb-tabs', role: 'tablist' });
  const body = h('div', { class: 'kb-body' });
  root.append(nav, body);

  const renderTabs = () => {
    nav.replaceChildren(
      ...TABS.map(([id, label]) => h('button', {
        type: 'button',
        role: 'tab',
        'aria-selected': String(tab === id),
        class: tab === id ? 'kb-tab active' : 'kb-tab',
        onclick: () => {
          tab = id;
          render();
        },
      }, id === 'kuis' ? `${label} (${quizSolved.size}/${QUIZ_QUESTIONS.length})` : label)),
    );
  };

  function renderRingkasan() {
    const ov = LAMPUNG_OVERVIEW;
    const stats = [
      ['Ibu Kota', ov.capital],
      ['Hari Jadi', ov.founded],
      ['Luas Daratan', `${ov.areaKm2.toLocaleString('id-ID')} km²`],
      ['Penduduk', ov.population],
      ['Administrasi', `${ov.regenciesCount} Kabupaten · ${ov.citiesCount} Kota`],
      ['Puncak Tertinggi', ov.highestPeak],
    ];
    return h('div', { class: 'kb-sec' },
      h('div', { class: 'kb-hero' },
        h('div', { class: 'kb-motto' }, ov.motto),
        h('p', {}, ov.mottoMeaning),
        h('p', { class: 'kb-subnote' }, `Dasar hukum: ${ov.legalBasis} · Letak: ${ov.coordinates}`),
        state && h('div', { class: 'kb-progress' },
          h('span', {}, `Daerah peta dikunjungi: ${visited.size}/12`),
          h('span', {}, `Kuis wawasan: ${quizSolved.size}/${QUIZ_QUESTIONS.length}`),
          h('span', {}, `Musim aktif: ${SEASONS_KB[activeSeason]?.name || 'Pancaroba'}`),
        ),
      ),
      h('div', { class: 'kb-stats' }, stats.map(([k, v]) => h('div', { class: 'kb-stat' }, h('small', {}, k), h('b', {}, v)))),
      h('h3', {}, 'Batas Wilayah'),
      h('div', { class: 'kb-grid-2' },
        Object.entries(ov.borders).map(([dir, val]) => h('div', { class: 'kb-card' }, h('b', {}, dir[0].toUpperCase() + dir.slice(1)), h('p', {}, val))),
      ),
      h('h3', {}, 'Falsafah Hidup: Piil Pesenggiri'),
      h('div', { class: 'kb-grid-2' },
        PIIL_PESENGGIRI.map((p) => h('div', { class: 'kb-card' }, h('b', {}, p.name), h('p', {}, p.meaning))),
      ),
      h('h3', {}, 'Linimasa Sejarah Lampung'),
      h('div', { class: 'kb-timeline' },
        ov.historyTimeline.map((t) => h('div', { class: 'kb-tl-item' }, h('span', { class: 'kb-era' }, t.era), h('div', {}, h('b', {}, t.title), h('p', {}, t.note)))),
      ),
    );
  }

  function renderWilayah() {
    const filtered = searchRegions(regionQuery).filter((r) => {
      if (regionFilter === 'game') return r.gamePlaces.length > 0;
      if (regionFilter === 'saibatin') return r.adat.toLowerCase().includes('saibatin');
      if (regionFilter === 'pepadun') return r.adat.toLowerCase().includes('pepadun');
      return true;
    });
    const current = filtered.find((r) => r.id === selectedRegionId) || filtered[0] || regionById(selectedRegionId) || REGIONS_KB[0];
    if (current) selectedRegionId = current.id;
    const climate = CLIMATE_ZONES.find((c) => c.id === current.climateZone);
    const linkedPlaces = current.gamePlaces.map((pid) => ({ pid, profile: placeProfile(pid), seen: visited.has(pid) }));

    const listEl = h('div', { class: 'kb-region-list' });
    const detailEl = h('div', { class: 'kb-region-detail' });

    const paintListAndDetail = () => {
      const items = searchRegions(regionQuery).filter((r) => {
        if (regionFilter === 'game') return r.gamePlaces.length > 0;
        if (regionFilter === 'saibatin') return r.adat.toLowerCase().includes('saibatin');
        if (regionFilter === 'pepadun') return r.adat.toLowerCase().includes('pepadun');
        return true;
      });
      const sel = items.find((r) => r.id === selectedRegionId) || items[0] || null;
      if (sel) selectedRegionId = sel.id;

      listEl.replaceChildren(
        ...(items.length ? items.map((r) => {
          const inGame = r.gamePlaces.length > 0;
          const explored = r.gamePlaces.some((pid) => visited.has(pid));
          return h('button', {
            type: 'button',
            class: `kb-region-btn${sel?.id === r.id ? ' active' : ''}`,
            onclick: () => {
              selectedRegionId = r.id;
              paintListAndDetail();
            },
          },
          h('b', {}, r.name),
          h('small', {}, `Ibu kota: ${r.capital} · ${r.areaKm2.toLocaleString('id-ID')} km²`),
          inGame && h('em', { class: explored ? 'kb-badge ok' : 'kb-badge' }, explored ? 'Sudah dikunjungi' : 'Ada di peta game'),
          );
        }) : [h('p', { class: 'kb-empty' }, 'Tidak ada wilayah yang cocok dengan pencarian.')]),
      );
      requestAnimationFrame(() => listEl.querySelector('.kb-region-btn.active')?.scrollIntoView({ block: 'nearest' }));

      if (!sel) {
        detailEl.replaceChildren(h('p', { class: 'kb-empty' }, 'Pilih kabupaten atau kota di sebelah kiri.'));
        return;
      }
      const cz = CLIMATE_ZONES.find((c) => c.id === sel.climateZone);
      const placesHere = sel.gamePlaces.map((pid) => ({ pid, prof: placeProfile(pid), seen: visited.has(pid) }));
      detailEl.replaceChildren(...[
        h('div', { class: 'kb-detail-head' },
          h('h3', {}, sel.name),
          h('span', { class: 'kb-badge' }, `${sel.type} · Ibu kota ${sel.capital}`),
        ),
        h('div', { class: 'kb-mini-grid' },
          h('div', {}, h('small', {}, 'Luas Wilayah'), h('b', {}, `${sel.areaKm2.toLocaleString('id-ID')} km²`)),
          h('div', {}, h('small', {}, 'Estimasi Penduduk'), h('b', {}, sel.population)),
          h('div', {}, h('small', {}, 'Koordinat'), h('b', {}, `${Math.abs(sel.coords[1]).toFixed(2)}° LS, ${sel.coords[0].toFixed(2)}° BT`)),
          h('div', {}, h('small', {}, 'Iklim Mikro'), h('b', {}, cz ? `${cz.name} (${cz.temp})` : '-')),
        ),
        h('div', { class: 'kb-fact-box' }, h('b', {}, 'Fakta Kunci: '), sel.fact),
        h('p', {}, h('b', {}, 'Masyarakat Adat: '), sel.adat),
        h('p', {}, h('b', {}, 'Bahasa & Dialek: '), sel.dialect),
        h('div', { class: 'kb-group' }, h('b', {}, 'Komoditas & Ekonomi'), tags(sel.commodities)),
        h('div', { class: 'kb-group' }, h('b', {}, 'Wisata & Landmark'), tags(sel.landmarks)),
        h('div', { class: 'kb-group' }, h('b', {}, 'Kuliner Khas'), tags(sel.culinary)),
        placesHere.length > 0 && h('div', { class: 'kb-game-link' },
          h('b', {}, 'Tautan di Peta Lampung Simulator:'),
          ...placesHere.map(({ prof, seen }) => h('p', {}, `${seen ? '✓' : '•'} ${prof.highlight} — Tips jalan: ${prof.roadTip}`)),
        ),
      ].filter(Boolean));
    };

    const searchInput = h('input', {
      type: 'search',
      class: 'kb-search',
      value: regionQuery,
      placeholder: 'Cari kabupaten, kota, wisata, komoditas, atau kuliner...',
      oninput: (e) => {
        regionQuery = e.target.value;
        paintListAndDetail();
      },
    });
    const filterRow = h('div', { class: 'kb-pills' },
      REGION_FILTERS.map(([fid, flabel]) => h('button', {
        type: 'button',
        class: regionFilter === fid ? 'kb-pill active' : 'kb-pill',
        onclick: () => {
          regionFilter = fid;
          render();
        },
      }, flabel)),
    );

    paintListAndDetail();
    // Gunakan variabel climate/linkedPlaces tidak perlu peringatan lint — sudah terpakai lewat paintListAndDetail.
    void climate;
    void linkedPlaces;

    return h('div', { class: 'kb-sec' },
      h('div', { class: 'kb-toolbar' }, searchInput, filterRow),
      h('div', { class: 'kb-split' }, listEl, detailEl),
    );
  }

  function renderGeografi() {
    return h('div', { class: 'kb-sec' },
      h('h3', {}, 'Tiga Zona Topografi Utama'),
      h('div', { class: 'kb-grid-3' },
        GEOGRAPHY_KB.topography.map((t) => h('div', { class: 'kb-card' }, h('b', {}, t.zone), h('small', {}, t.areas), h('p', {}, t.desc))),
      ),
      h('h3', {}, 'Gunung Utama & Vulkanisme'),
      h('div', { class: 'kb-grid-2' },
        GEOGRAPHY_KB.mountains.map((m) => h('div', { class: 'kb-card' }, h('b', {}, `${m.name} (${m.elevation})`), h('small', {}, m.region), h('p', {}, m.note))),
      ),
      h('h3', {}, 'Sungai Besar (Way) & Perairan'),
      h('div', { class: 'kb-grid-2' },
        GEOGRAPHY_KB.rivers.map((r) => h('div', { class: 'kb-card' }, h('b', {}, r.name), h('small', {}, r.basin), h('p', {}, r.note))),
        GEOGRAPHY_KB.lakesAndBays.map((l) => h('div', { class: 'kb-card' }, h('b', {}, `${l.name} · ${l.kind}`), h('small', {}, l.region), h('p', {}, l.note))),
      ),
      h('h3', {}, 'Kawasan Konservasi & Kearifan Ekologis'),
      h('div', { class: 'kb-grid-2' },
        ENVIRONMENT_KB.conservation.map((c) => h('div', { class: 'kb-card' }, h('b', {}, c.name), h('small', {}, `${c.area} · ${c.focus}`), h('p', {}, c.desc))),
      ),
      h('h3', {}, 'Flora & Fauna Khas Dilindungi'),
      h('div', { class: 'kb-grid-2' },
        ENVIRONMENT_KB.wildlife.map((w) => h('div', { class: 'kb-card' }, h('b', {}, w.name), h('small', {}, `${w.status} · ${w.habitat}`), h('p', {}, w.note))),
      ),
      h('h3', {}, 'Kebencanaan Geologi & Tantangan Lingkungan'),
      h('div', { class: 'kb-grid-2' },
        GEOGRAPHY_KB.hazards.map((hz) => h('div', { class: 'kb-card warn' }, h('b', {}, hz.name), h('small', {}, hz.area), h('p', {}, hz.note))),
        ENVIRONMENT_KB.challenges.map((ch) => h('div', { class: 'kb-card warn' }, h('b', {}, ch.issue), h('p', {}, ch.detail))),
      ),
    );
  }

  function renderMusim() {
    return h('div', { class: 'kb-sec' },
      h('p', { class: 'kb-intro' }, 'Iklim Provinsi Lampung adalah tropis basah yang dipengaruhi pergantian Angin Muson Barat dan Timur serta pegunungan Bukit Barisan. Pilihan Musim di layar judul atau menu Jeda (Esc) langsung memengaruhi pola hujan, kabut Liwa, dan basahnya jalanan di game.'),
      h('div', { class: 'kb-grid-3' },
        Object.values(SEASONS_KB).map((s) => h('div', { class: `kb-card${s.id === activeSeason ? ' highlight' : ''}` },
          h('b', {}, s.id === activeSeason ? `${s.name} (Aktif)` : s.name),
          h('small', {}, `${s.months} · ${s.wind}`),
          h('p', {}, s.summary),
          h('p', { class: 'kb-note' }, h('b', {}, 'Efek Jalanan: '), s.roadEffect),
          h('p', { class: 'kb-note' }, h('b', {}, 'Alam & Wisata: '), s.natureNote),
        )),
      ),
      h('h3', {}, 'Lima Zona Iklim Mikro Lampung'),
      h('div', { class: 'kb-grid-2' },
        CLIMATE_ZONES.map((c) => h('div', { class: 'kb-card' },
          h('b', {}, c.name),
          h('small', {}, `Suhu ${c.temp} · Curah hujan ${c.rainfall}`),
          h('p', {}, c.desc),
        )),
      ),
      h('div', { class: 'kb-fact-box' },
        h('b', {}, 'Anomali Iklim Global (ENSO): '),
        'El Niño memperpanjang kemarau dan meningkatkan risiko kebakaran lahan gambut/ilalang di Mesuji, Tulang Bawang, dan Way Kambas; sedangkan La Niña memperkuat curah hujan yang rawan memicu banjir perkotaan dan longsor di Bukit Barisan.',
      ),
    );
  }

  function renderAdat() {
    const dictList = h('div', { class: 'kb-dict' });
    const paintDict = () => {
      const rows = searchDictionary(dictQuery);
      dictList.replaceChildren(
        h('div', { class: 'kb-dict-row head' }, h('span', {}, 'Indonesia'), h('span', {}, 'Dialek A (Api)'), h('span', {}, 'Dialek O (Nyo)'), h('span', {}, 'Catatan')),
        ...(rows.length
          ? rows.map((d) => h('div', { class: 'kb-dict-row' },
            h('b', {}, d.indo),
            h('span', { 'data-label': 'Dialek A (Api)' }, d.dialekA),
            h('span', { 'data-label': 'Dialek O (Nyo)' }, d.dialekO),
            h('small', { 'data-label': 'Catatan' }, d.note),
          ))
          : [h('p', { class: 'kb-empty' }, 'Kata tidak ditemukan di kamus mini.')]),
      );
    };
    paintDict();

    return h('div', { class: 'kb-sec' },
      h('h3', {}, 'Demografi & Keberagaman Suku ("Miniatur Indonesia")'),
      h('p', { class: 'kb-intro' }, 'Berawal dari kolonisasi Gedong Tataan tahun 1905 (155 KK dari Kedu ke Desa Bagelen) dan transmigrasi nasional, Lampung berkembang menjadi provinsi multikultural yang memadukan masyarakat asli Lampung dengan beragam suku Nusantara.'),
      h('div', { class: 'kb-grid-2' },
        DEMOGRAPHY_ETHNICS.map((e) => h('div', { class: 'kb-card' }, h('b', {}, `${e.group} (${e.share})`), h('p', {}, e.notes))),
      ),
      h('h3', {}, 'Dua Jurai Masyarakat Adat: Saibatin vs Pepadun'),
      h('div', { class: 'kb-table' },
        h('div', { class: 'kb-trow head' }, h('span', {}, 'Aspek'), h('span', {}, 'Lampung Saibatin (Peminggir)'), h('span', {}, 'Lampung Pepadun')),
        ...ADAT_COMPARISON.map((row) => h('div', { class: 'kb-trow' },
          h('b', {}, row.aspect),
          h('span', { 'data-label': 'Saibatin' }, row.saibatin),
          h('span', { 'data-label': 'Pepadun' }, row.pepadun),
        )),
      ),
      h('h3', {}, 'Tradisi, Tari, Musik, Wastra & Arsitektur'),
      h('div', { class: 'kb-grid-2' },
        CULTURAL_HERITAGE.map((c) => h('div', { class: 'kb-card' }, h('b', {}, c.name), h('small', {}, `${c.kind} · ${c.area}`), h('p', {}, c.desc))),
      ),
      h('h3', {}, `Aksara Tradisional: ${AKSARA_LAMPUNG.name}`),
      h('p', { class: 'kb-intro' }, `${AKSARA_LAMPUNG.origin} ${AKSARA_LAMPUNG.childNote}`),
      h('div', { class: 'kb-aksara' }, AKSARA_LAMPUNG.letters.map((l, i) => h('div', { class: 'kb-glyph' }, h('small', {}, String(i + 1)), h('b', {}, l)))),
      h('h3', {}, 'Kamus Mini Bahasa Lampung (Dialek A & O)'),
      h('input', {
        type: 'search',
        class: 'kb-search',
        value: dictQuery,
        placeholder: 'Cari kosakata (mis. tabik, makan, rumah, way, tamong)...',
        oninput: (e) => {
          dictQuery = e.target.value;
          paintDict();
        },
      }),
      dictList,
    );
  }

  function renderWisataEkonomi() {
    const spots = tourismCat === 'semua' ? TOURISM_KB : TOURISM_KB.filter((t) => t.category === tourismCat);
    return h('div', { class: 'kb-sec' },
      h('h3', {}, 'Destinasi Wisata Unggulan'),
      h('div', { class: 'kb-pills' },
        TOURISM_CATS.map(([cid, clabel]) => h('button', {
          type: 'button',
          class: tourismCat === cid ? 'kb-pill active' : 'kb-pill',
          onclick: () => {
            tourismCat = cid;
            render();
          },
        }, clabel)),
      ),
      h('div', { class: 'kb-grid-2' },
        spots.map((t) => h('div', { class: 'kb-card' }, h('b', {}, t.name), h('small', {}, `${t.region} · Waktu terbaik: ${t.bestSeason}`), h('p', {}, t.desc))),
      ),
      h('h3', {}, 'Ensiklopedia Kuliner Khas Lampung'),
      h('div', { class: 'kb-grid-2' },
        CULINARY_KB.map((c) => h('div', { class: 'kb-card' }, h('b', {}, c.name), h('small', {}, `${c.origin} · ${c.ingredients}`), h('p', {}, c.desc))),
      ),
      h('h3', {}, 'Komoditas Unggulan Ekonomi Lampung'),
      h('div', { class: 'kb-grid-3' },
        ECONOMY_KB.commodities.map((cm) => h('div', { class: 'kb-card' }, h('b', {}, cm.name), h('small', {}, cm.rank), h('p', {}, `Sentra: ${cm.hubs}`))),
      ),
      h('h3', {}, 'Infrastruktur Transportasi & Dinamika Jalanan'),
      h('div', { class: 'kb-grid-2' },
        ECONOMY_KB.infrastructure.map((inf) => h('div', { class: 'kb-card' }, h('b', {}, inf.name), h('p', {}, inf.desc))),
      ),
      h('div', { class: 'kb-fact-box' },
        h('b', {}, 'Catatan Jalanan Daerah: '),
        ECONOMY_KB.roadCulture.join(' '),
      ),
    );
  }

  function renderKuis() {
    const q = QUIZ_QUESTIONS[quizIndex];
    const solvedBefore = quizSolved.has(q.id);
    const answered = quizPick !== null;
    const correct = answered && quizPick === q.answer;

    return h('div', { class: 'kb-sec' },
      h('div', { class: 'kb-quiz-head' },
        h('span', { class: 'kb-badge' }, `Soal ${quizIndex + 1}/${QUIZ_QUESTIONS.length} · ${q.topic}`),
        h('span', { class: 'kb-badge ok' }, `Tuntas: ${quizSolved.size}/${QUIZ_QUESTIONS.length}`),
      ),
      h('div', { class: 'kb-quiz-card' },
        h('h3', {}, q.question),
        h('div', { class: 'kb-quiz-opts' },
          q.options.map((opt, idx) => {
            let cls = 'kb-qopt';
            if (answered) {
              if (idx === q.answer) cls += ' right';
              else if (idx === quizPick) cls += ' wrong';
            }
            return h('button', {
              type: 'button',
              class: cls,
              disabled: answered,
              onclick: () => {
                quizPick = idx;
                if (idx === q.answer && !quizSolved.has(q.id)) {
                  quizSolved.add(q.id);
                  onQuizReward?.(q);
                }
                render();
              },
            }, `${String.fromCharCode(65 + idx)}. ${opt}`);
          }),
        ),
        answered && h('div', { class: `kb-fact-box ${correct ? 'ok' : 'warn'}` },
          h('b', {}, correct ? (solvedBefore ? 'Benar! ' : 'Benar! (+Rp2.000 saat bermain) ') : 'Belum tepat. '),
          q.explain,
        ),
        h('div', { class: 'kb-quiz-nav' },
          h('button', {
            type: 'button',
            onclick: () => {
              quizIndex = (quizIndex - 1 + QUIZ_QUESTIONS.length) % QUIZ_QUESTIONS.length;
              quizPick = null;
              render();
            },
          }, '← Sebelumnya'),
          h('button', {
            type: 'button',
            class: 'big',
            onclick: () => {
              quizIndex = (quizIndex + 1) % QUIZ_QUESTIONS.length;
              quizPick = null;
              render();
            },
          }, 'Soal Berikutnya →'),
        ),
      ),
      h('div', { class: 'kb-quiz-dots' },
        QUIZ_QUESTIONS.map((item, idx) => h('button', {
          type: 'button',
          class: `kb-qdot${idx === quizIndex ? ' current' : ''}${quizSolved.has(item.id) ? ' done' : ''}`,
          title: `${idx + 1}. ${item.topic}`,
          onclick: () => {
            quizIndex = idx;
            quizPick = null;
            render();
          },
        }, String(idx + 1))),
      ),
    );
  }

  function render() {
    renderTabs();
    const views = {
      ringkasan: renderRingkasan,
      wilayah: renderWilayah,
      geografi: renderGeografi,
      musim: renderMusim,
      adat: renderAdat,
      wisata: renderWisataEkonomi,
      kuis: renderKuis,
    };
    body.replaceChildren((views[tab] || renderRingkasan)());
  }

  void onClose;
  render();
  return root;
}
