// Pemutar musik online asli (YouTube IFrame API & Radio Live Streaming HTML5 Audio)
// untuk musik kendaraan dan sound system hajatan, dengan fallback otomatis bila offline/diblokir.
import { HAJATAN_YT_IDS, HAJATAN_STREAM_FALLBACK } from './music.js';

let ytPromise = null;

function loadYouTubeAPI() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.reject(new Error('no-dom'));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytPromise) return ytPromise;
  ytPromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ytPromise = null;
      reject(new Error('yt-timeout'));
    }, 9000);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      prev?.();
      resolve(window.YT);
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    tag.onerror = () => {
      clearTimeout(timer);
      ytPromise = null;
      reject(new Error('yt-load-failed'));
    };
    document.head.appendChild(tag);
  });
  return ytPromise;
}

class OnlineDeck {
  constructor(name, dockEl) {
    this.name = name;
    this.dockEl = dockEl;
    this.slotEl = null;
    this.yt = null;
    this.ytReady = false;
    this.ytBooting = false;
    this.audioEl = null;
    this.mode = 'idle'; // 'idle' | 'youtube' | 'stream'
    this.state = 'idle'; // 'idle' | 'loading' | 'playing' | 'paused' | 'need-click' | 'fallback'
    this.planKey = '';
    this.ytIds = [];
    this.ytIdx = 0;
    this.streamUrl = null;
    this.activeVideoId = null;
    this.targetVol = 0;
    this.appliedVol = -1;
    this.zeroSince = 0;
    this.loadTimer = null;
    this.pausedByZero = false;
  }

  get isHandlingAudio() {
    // True selama sedang menyambung atau sudah memutar online (sehingga sintesis offline tidak dobel).
    return this.state === 'playing' || this.state === 'loading' || this.state === 'need-click';
  }

  get isPlaying() {
    return this.state === 'playing';
  }

  ensureSlot() {
    if (this.slotEl || !this.dockEl) return this.slotEl;
    const holder = document.createElement('div');
    holder.className = `yt-slot yt-slot-${this.name}`;
    const inner = document.createElement('div');
    inner.id = `yt-player-${this.name}`;
    holder.appendChild(inner);
    this.dockEl.appendChild(holder);
    this.slotEl = holder;
    return holder;
  }

  clearLoadTimer() {
    if (this.loadTimer) {
      clearTimeout(this.loadTimer);
      this.loadTimer = null;
    }
  }

  stopAudioEl() {
    if (!this.audioEl) return;
    try {
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
    } catch { /* abaikan */ }
  }

  stopAll() {
    this.clearLoadTimer();
    this.mode = 'idle';
    this.state = 'idle';
    this.planKey = '';
    this.activeVideoId = null;
    this.appliedVol = -1;
    this.stopAudioEl();
    if (this.yt && this.ytReady) {
      try { this.yt.pauseVideo(); } catch { /* abaikan */ }
    }
  }

  setPlan(ytIds = [], streamUrl = null, key = '') {
    const cleanKey = key || `${ytIds.join(',')}|${streamUrl || ''}`;
    if (cleanKey === this.planKey && this.state !== 'fallback') return;
    this.planKey = cleanKey;
    this.ytIds = [...ytIds];
    this.ytIdx = 0;
    this.streamUrl = streamUrl || null;
    this.activeVideoId = null;
    this.appliedVol = -1;
    this.pausedByZero = false;
    this.clearLoadTimer();

    if (!this.ytIds.length && !this.streamUrl) {
      this.stopAll();
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.state = 'fallback';
      return;
    }
    if (this.ytIds.length) this.tryYouTube(0);
    else this.tryStream();
  }

  tryYouTube(idx) {
    this.stopAudioEl();
    if (idx >= this.ytIds.length) {
      if (this.streamUrl) return this.tryStream();
      this.state = 'fallback';
      this.mode = 'idle';
      return;
    }
    this.ytIdx = idx;
    const videoId = this.ytIds[idx];
    this.activeVideoId = videoId;
    this.mode = 'youtube';
    this.state = 'loading';
    this.clearLoadTimer();
    // Jika 8 detik belum juga masuk status playing, coba video cadangan / radio / fallback sintesis.
    this.loadTimer = setTimeout(() => {
      if (this.state === 'loading' && this.mode === 'youtube' && this.activeVideoId === videoId) {
        this.tryYouTube(idx + 1);
      }
    }, 8500);

    if (this.yt && this.ytReady) {
      try {
        this.yt.loadVideoById({ videoId, startSeconds: 0 });
        this.yt.setVolume(Math.max(0, Math.min(100, this.targetVol)));
        this.yt.unMute();
        this.yt.playVideo();
      } catch {
        this.tryYouTube(idx + 1);
      }
      return;
    }

    if (this.ytBooting) return;
    this.ytBooting = true;
    this.ensureSlot();
    loadYouTubeAPI()
      .then((YT) => {
        this.ytBooting = false;
        const vid = this.activeVideoId || this.ytIds[0];
        if (!vid || this.mode !== 'youtube') return;
        const origin = typeof window !== 'undefined' && /^https?:/.test(window.location.origin) ? window.location.origin : undefined;
        this.yt = new YT.Player(`yt-player-${this.name}`, {
          width: '240',
          height: '135',
          videoId: vid,
          playerVars: {
            autoplay: 1,
            controls: 1,
            disablekb: 1,
            fs: 0,
            loop: 1,
            modestbranding: 1,
            playsinline: 1,
            playlist: vid,
            rel: 0,
            ...(origin ? { origin } : {}),
          },
          events: {
            onReady: (e) => {
              this.ytReady = true;
              const want = this.activeVideoId;
              if (this.mode !== 'youtube' || !want) {
                try { e.target.pauseVideo(); } catch { /* abaikan */ }
                return;
              }
              try {
                if (want !== vid) e.target.loadVideoById({ videoId: want, startSeconds: 0 });
                e.target.unMute();
                e.target.setVolume(Math.max(0, Math.min(100, this.targetVol)));
                this.appliedVol = this.targetVol;
                if (this.targetVol > 0) e.target.playVideo();
              } catch { /* abaikan */ }
            },
            onStateChange: (e) => {
              if (this.mode !== 'youtube') return;
              const s = e.data;
              if (s === YT.PlayerState.PLAYING) {
                this.clearLoadTimer();
                this.state = 'playing';
                this.pausedByZero = false;
              } else if (s === YT.PlayerState.ENDED) {
                try { e.target.seekTo(0); e.target.playVideo(); } catch { /* abaikan */ }
              } else if (s === YT.PlayerState.BUFFERING) {
                if (this.state !== 'playing') this.state = 'loading';
              } else if (s === YT.PlayerState.UNSTARTED || s === YT.PlayerState.CUED) {
                if (this.targetVol > 0) {
                  try { e.target.playVideo(); } catch { /* abaikan */ }
                }
              } else if (s === YT.PlayerState.PAUSED && this.targetVol > 0 && !this.pausedByZero) {
                // Jika browser menahan autoplay sebelum interaksi langsung, tampilkan tombol klik mulai.
                this.state = 'need-click';
              }
            },
            onError: () => {
              if (this.mode !== 'youtube') return;
              this.clearLoadTimer();
              this.tryYouTube(this.ytIdx + 1);
            },
          },
        });
      })
      .catch(() => {
        this.ytBooting = false;
        this.clearLoadTimer();
        if (this.streamUrl) this.tryStream();
        else {
          this.mode = 'idle';
          this.state = 'fallback';
        }
      });
  }

  tryStream() {
    if (this.yt && this.ytReady) {
      try { this.yt.pauseVideo(); } catch { /* abaikan */ }
    }
    this.activeVideoId = null;
    if (!this.streamUrl || typeof Audio === 'undefined') {
      this.mode = 'idle';
      this.state = 'fallback';
      return;
    }
    this.mode = 'stream';
    this.state = 'loading';
    this.clearLoadTimer();
    if (!this.audioEl) {
      const el = new window.Audio();
      el.preload = 'none';
      el.playsInline = true;
      el.addEventListener('playing', () => {
        if (this.mode !== 'stream') return;
        this.clearLoadTimer();
        this.state = 'playing';
      });
      el.addEventListener('error', () => {
        if (this.mode !== 'stream') return;
        this.clearLoadTimer();
        this.mode = 'idle';
        this.state = 'fallback';
      });
      this.audioEl = el;
    }
    this.audioEl.src = this.streamUrl;
    this.audioEl.volume = Math.max(0, Math.min(1, this.targetVol / 100));
    this.appliedVol = this.targetVol;
    this.loadTimer = setTimeout(() => {
      if (this.state === 'loading' && this.mode === 'stream') {
        this.stopAudioEl();
        this.mode = 'idle';
        this.state = 'fallback';
      }
    }, 8500);
    const p = this.audioEl.play();
    if (p?.catch) {
      p.catch((err) => {
        if (this.mode !== 'stream') return;
        if (err?.name === 'NotAllowedError') this.state = 'need-click';
        else {
          this.clearLoadTimer();
          this.mode = 'idle';
          this.state = 'fallback';
        }
      });
    }
  }

  // Dipanggil dari aksi klik tombol user untuk membangunkan autoplay bila sempat ditahan browser.
  kickPlay() {
    if (this.mode === 'youtube' && this.yt && this.ytReady) {
      try {
        this.yt.unMute();
        this.yt.setVolume(Math.max(10, this.targetVol));
        this.yt.playVideo();
      } catch { /* abaikan */ }
    } else if (this.mode === 'stream' && this.audioEl) {
      this.audioEl.play().catch(() => {});
    } else if (this.state === 'fallback' && (this.ytIds.length || this.streamUrl)) {
      this.planKey = '';
      this.setPlan(this.ytIds, this.streamUrl);
    }
  }

  setVolume(vol, nowMs) {
    const v = Math.round(Math.max(0, Math.min(100, vol)));
    this.targetVol = v;
    if (v <= 0) {
      if (!this.zeroSince) this.zeroSince = nowMs;
      if (this.appliedVol !== 0) {
        this.appliedVol = 0;
        if (this.mode === 'youtube' && this.yt && this.ytReady) {
          try { this.yt.setVolume(0); } catch { /* abaikan */ }
        } else if (this.mode === 'stream' && this.audioEl) {
          this.audioEl.volume = 0;
        }
      }
      // Jeda pemutaran jika bisu > 2,2 detik supaya hemat kuota & baterai.
      if (nowMs - this.zeroSince > 2200 && !this.pausedByZero) {
        this.pausedByZero = true;
        if (this.mode === 'youtube' && this.yt && this.ytReady) {
          try { this.yt.pauseVideo(); } catch { /* abaikan */ }
        } else if (this.mode === 'stream' && this.audioEl) {
          try { this.audioEl.pause(); } catch { /* abaikan */ }
        }
      }
      return;
    }

    this.zeroSince = 0;
    if (this.pausedByZero) {
      this.pausedByZero = false;
      if (this.mode === 'youtube' && this.yt && this.ytReady) {
        try { this.yt.unMute(); this.yt.playVideo(); } catch { /* abaikan */ }
      } else if (this.mode === 'stream' && this.audioEl) {
        this.audioEl.play().catch(() => {});
      }
    }

    if (Math.abs(v - this.appliedVol) >= 1) {
      this.appliedVol = v;
      if (this.mode === 'youtube' && this.yt && this.ytReady) {
        try { this.yt.setVolume(v); } catch { /* abaikan */ }
      } else if (this.mode === 'stream' && this.audioEl) {
        this.audioEl.volume = v / 100;
      }
    }
  }

  status() {
    return {
      mode: this.mode,
      state: this.state,
      videoId: this.activeVideoId,
      streamUrl: this.mode === 'stream' ? this.streamUrl : null,
    };
  }
}

export class OnlineAudio {
  constructor() {
    this.dock = null;
    this.visible = false;
    this.main = null;
    this.hajatan = null;
    this.hajatanTrackIdx = 0;
  }

  ensureDock() {
    if (this.dock || typeof document === 'undefined') return this.dock;
    const dock = document.createElement('div');
    dock.id = 'yt-dock';
    dock.className = 'yt-dock hidden-deck';
    const bar = document.createElement('div');
    bar.className = 'yt-dock-bar';
    const title = document.createElement('span');
    title.textContent = 'Pemutar Online (YouTube)';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Sembunyikan';
    close.onclick = () => this.setVisible(false);
    bar.append(title, close);
    dock.appendChild(bar);
    document.body.appendChild(dock);
    this.dock = dock;
    this.main = new OnlineDeck('main', dock);
    this.hajatan = new OnlineDeck('hajatan', dock);
    return dock;
  }

  setVisible(show) {
    this.visible = !!show;
    if (this.dock) this.dock.classList.toggle('hidden-deck', !this.visible);
  }

  toggleVisible() {
    this.ensureDock();
    this.setVisible(!this.visible);
    return this.visible;
  }

  setHajatanTrackIndex(idx) {
    this.hajatanTrackIdx = Math.abs(Math.floor(idx || 0)) % HAJATAN_YT_IDS.length;
  }

  // Dipanggil setiap frame dari Audio.tickMusic.
  sync({ useOnlineMain, mainSource, mainVol, useOnlineHajatan, hajatanVol }) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!useOnlineMain && !useOnlineHajatan && !this.dock) return;
    this.ensureDock();

    if (useOnlineMain && mainSource && mainSource.mode === 'online') {
      this.main.setPlan(mainSource.ytIds, mainSource.streamUrl, `${mainSource.track.id}|${mainSource.ytIds[0] || mainSource.streamUrl}`);
      this.main.setVolume(mainVol, now);
    } else if (this.main) {
      this.main.setVolume(0, now);
    }

    if (useOnlineHajatan) {
      const start = this.hajatanTrackIdx % HAJATAN_YT_IDS.length;
      const rotated = [...HAJATAN_YT_IDS.slice(start), ...HAJATAN_YT_IDS.slice(0, start)];
      this.hajatan.setPlan(rotated, HAJATAN_STREAM_FALLBACK, `hajatan-${start}`);
      this.hajatan.setVolume(hajatanVol, now);
    } else if (this.hajatan) {
      this.hajatan.setVolume(0, now);
    }
  }

  // Ulang / paksa mulai pemutaran dari klik tombol pengguna.
  kickAll() {
    this.main?.kickPlay();
    this.hajatan?.kickPlay();
  }

  get mainReady() {
    return !!this.main?.isHandlingAudio;
  }

  get hajatanReady() {
    return !!this.hajatan?.isHandlingAudio;
  }

  status(which = 'main') {
    const deck = which === 'hajatan' ? this.hajatan : this.main;
    if (!deck) return { mode: 'idle', state: 'idle', videoId: null, streamUrl: null };
    return deck.status();
  }
}
