// 마녀의 계약서
// 1일차: 이동, 마법탄, 기본형 적, 충돌, 체력, 게임오버
// 2일차: 경험치, 위험한 계약, 3분 타이머, 결과 화면
// 3일차: 마법 선택(마법탄·회전 구체·주변 폭발), 돌진형·단단한 형, 계약 8종
// 4일차: 중간 보스와 상자, 3:00 보스, 보스 처치 후 무한 모드, 맵 아이템(회복·자석), 결과 화면 계약 목록
// 4일차: 보조무기 3종(보조무기 계약), 계약 추가, 진화 계약 4종
// 4일차: 메인 무기 강화 계약(Lv 4까지), 메인 무기 진화 3종
// 4일차: 최고 기록, 타격감(피해 숫자·파편·화면 흔들림·빨간 번쩍임), 합성 효과음
// 4일차: 일시정지 창(Esc), 무기별 피해표(일시정지·게임 종료)
// 4일차: 배경음악 3곡, 설정 창(배경음악·효과음 크기, 음소거)
// 5일차: 시작 화면과 조작 안내
// 주소 끝에 ?debug 를 붙이면 충돌 범위와 상태 정보가 보입니다.
(() => {
  const D = window.GAME_DATA;
  const DEBUG = new URLSearchParams(location.search).has('debug');
  const TAU = Math.PI * 2;
  const PACT = Object.fromEntries(D.pacts.list.map((p) => [p.id, p]));

  // 계약이 바꾸는 능력치. lowerIsBetter 면 값이 줄어드는 쪽이 이득, flat 이면 더하는 값입니다.
  const STAT_INFO = {
    damageMul: { label: '공격력', lowerIsBetter: false },
    cooldownMul: { label: '공격 주기', lowerIsBetter: true },
    areaMul: { label: '마법 크기', lowerIsBetter: false }, // 탄·구체·파편 크기, 폭발·불길 반경, 번개가 튀는 거리
    maxHpMul: { label: '최대 체력', lowerIsBetter: false },
    damageTakenMul: { label: '받는 피해', lowerIsBetter: true },
    speedMul: { label: '이동 속도', lowerIsBetter: false },
    xpMul: { label: '획득 경험치', lowerIsBetter: false },
    enemySpeedMul: { label: '적 이동 속도', lowerIsBetter: true },
    pickupMul: { label: '경험치 줍는 거리', lowerIsBetter: false },
    maxHpAdd: { label: '최대 체력', flat: true },
    heal: { label: '체력 회복', flat: true },
    killHeal: { label: '처치 시 체력 회복', flat: true },
    lowHpBonus: { label: '체력 절반 이하일 때 공격력', flat: true, pct: true },
  };

  const baseStats = () => ({
    damageMul: 1, cooldownMul: 1, areaMul: 1, damageTakenMul: 1, speedMul: 1, xpMul: 1,
    enemySpeedMul: 1, pickupMul: 1, killHeal: 0, lowHpBonus: 0,
  });

  function describeEffects(effects) {
    const gains = [], costs = [];
    for (const [stat, value] of Object.entries(effects)) {
      const info = STAT_INFO[stat];
      if (info.flat) {
        const amount = info.pct ? `${Math.round(Math.abs(value) * 100)}%` : Math.abs(value);
        (value > 0 ? gains : costs).push(`${info.label} ${value > 0 ? '+' : '−'}${amount}`);
        continue;
      }
      const pct = Math.round((value - 1) * 100);
      if (pct === 0) continue;
      const line = `${info.label} ${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`;
      ((value < 1) === info.lowerIsBetter ? gains : costs).push(line);
    }
    return { gains, costs };
  }

  // 메인 무기 수치: 기본값 + 레벨 값(또는 진화 값)
  const spellAt = (id, level) => ({ ...D.spells[id], ...(D.spells[id].levels[level - 1] || {}) });

  function spellLine(id, s) {
    if (id === 'bolt') return `피해 ${s.damage} · ${s.cooldownSec}초마다 · ${s.count}발`;
    if (id === 'orbit') return `피해 ${s.damage} · 구체 ${s.count}개 · 반경 ${s.orbitRadius}`;
    if (id === 'nova') return `피해 ${s.damage} · ${s.cooldownSec}초마다 · 반경 ${s.radius}`;
    return '';
  }

  function weaponLine(w) {
    if (w.id === 'chain') return `피해 ${w.damage} · 적 ${w.chains}명 연쇄 · ${w.cooldownSec}초마다`;
    if (w.id === 'frost') return `피해 ${w.damage} · 파편 ${w.count}개 · 둔화 ${Math.round(w.slow * 100)}%`;
    if (w.id === 'flame') {
      return w.trail
        ? `피해 ${w.damage}/${w.tickSec}초 · 지나간 자리에 불길`
        : `피해 ${w.damage}/${w.tickSec}초 · 반경 ${w.radius} · ${w.cooldownSec}초마다`;
    }
    return '';
  }

  // ---------- 브라우저 저장소 (최고 기록, 소리 끔). 막혀 있어도 게임은 그대로 돌아갑니다 ----------
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 저장 못 해도 무시 */ }
    },
  };

  // ---------- 효과음: 파일 없이 Web Audio 로 합성 (나중에 소리 파일로 바꿀 수 있음) ----------
  // gapMs: 같은 소리가 이 간격보다 자주 나지 않게 해서 시끄럽게 겹치지 않도록 함
  const SFX_DEFS = {
    hit: { gapMs: 45, play: (a) => a.tone(620, 320, 0.04, 'square', 0.1) },
    kill: { gapMs: 30, play: (a) => a.noise(0.08, 0.4, 1400) },
    hurt: { gapMs: 100, play: (a) => a.tone(170, 60, 0.2, 'sawtooth', 0.22) },
    level: { gapMs: 200, play: (a) => [523, 659, 784].forEach((f, i) => a.tone(f, f, 0.09, 'triangle', 0.16, i * 0.07)) },
    chest: { gapMs: 200, play: (a) => [392, 523, 659, 784].forEach((f, i) => a.tone(f, f, 0.08, 'triangle', 0.16, i * 0.06)) },
    pick: { gapMs: 80, play: (a) => a.tone(880, 1100, 0.06, 'sine', 0.14) },
    item: { gapMs: 80, play: (a) => a.tone(660, 990, 0.12, 'sine', 0.16) },
    warn: { gapMs: 500, play: (a) => a.tone(110, 70, 0.5, 'sawtooth', 0.18) },
    evolve: { gapMs: 300, play: (a) => [523, 659, 784, 1047].forEach((f) => a.tone(f, f, 0.45, 'triangle', 0.08)) },
    clear: { gapMs: 500, play: (a) => [523, 659, 784, 1047].forEach((f, i) => a.tone(f, f, 0.18, 'triangle', 0.16, i * 0.1)) },
    over: { gapMs: 500, play: (a) => a.tone(392, 130, 0.7, 'triangle', 0.2) },
  };

  // 설정 창의 크기 값(0~200%, 기본 100%). 저장된 값이 이상하면 100%로
  const loadLevel = (key) => {
    const v = Number(store.get(key, 100));
    return Number.isFinite(v) ? Math.min(200, Math.max(0, Math.round(v / 10) * 10)) : 100;
  };

  const Sfx = {
    ctx: null,
    muted: store.get('witch.muted', false),
    level: loadLevel('witch.sfxVol'), // 설정 창의 효과음 크기(%)
    last: {},
    // 브라우저는 사용자가 화면을 누르거나 키를 누른 뒤에만 소리를 낼 수 있습니다.
    unlock() {
      Music.unlock(); // 배경음악도 같은 첫 클릭·키 입력에서 시작
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = D.audio.volume * this.level / 100;
        this.master.connect(this.ctx.destination);
        const n = Math.floor(this.ctx.sampleRate * 0.2);
        this.noiseBuf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { this.ctx = null; }
    },
    play(name) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const def = SFX_DEFS[name];
      const now = performance.now();
      if (now - (this.last[name] || 0) < def.gapMs) return;
      this.last[name] = now;
      try { def.play(this); } catch (e) { /* 소리 오류는 게임을 멈추지 않음 */ }
    },
    tone(f0, f1, dur, type, vol, delay = 0) {
      const c = this.ctx, t = c.currentTime + delay;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.02);
    },
    noise(dur, vol, freq) {
      const c = this.ctx, t = c.currentTime;
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = this.noiseBuf;
      f.type = 'bandpass';
      f.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(this.master);
      src.start(t);
      src.stop(t + dur);
    },
    setMuted(m) {
      this.muted = m;
      store.set('witch.muted', m);
      Music.applyMuted(); // 음소거는 배경음악에도 적용
    },
    setLevel(pct) {
      this.level = pct;
      store.set('witch.sfxVol', pct);
      if (this.master) this.master.gain.value = D.audio.volume * pct / 100;
    },
  };

  // ---------- 배경음악: 진행 단계에 맞춰 곡이 바뀌고, 일시정지·창 전환·소리 끄기·게임 오버와 연결 ----------
  // 곡은 필요할 때 불러옵니다(처음 열 때 한꺼번에 받지 않음). 브라우저 규칙상 첫 클릭·키 입력 뒤에 재생됩니다.
  const Music = {
    els: {},            // 곡 이름 → <audio>
    name: null,         // 지금 틀어야 하는 곡
    unlocked: false,
    gamePaused: false,  // 일시정지 창이 열려 있음
    focusLost: false,   // 창·탭이 가려짐
    stopped: false,     // 게임 오버 뒤 멈춤
    level: loadLevel('witch.musicVol'), // 설정 창의 배경음악 크기(%)
    // 실제 재생 크기 = 기본 크기 × 설정(%)
    target() { return Math.min(1, D.audio.musicVolume * this.level / 100); },
    setLevel(pct) {
      this.level = pct;
      store.set('witch.musicVol', pct);
      const a = this.els[this.name];
      if (a && !a.paused && !a._looping && !this.stopped) this.fade(a, this.target(), 150);
    },
    ensure(name) {
      if (!this.els[name] && D.audio.music[name]) {
        const a = new Audio(D.audio.music[name].file);
        a.loop = false;     // 반복은 tick 이 직접 처리(파일 끝의 무음 구간을 건너뛰기 위해)
        a.preload = 'auto';
        a.volume = 0;
        a.muted = Sfx.muted;
        // 혹시 파일 끝까지 재생되면 처음부터 다시
        a.addEventListener('ended', () => { a._looping = false; a.currentTime = 0; this.sync(); });
        this.els[name] = a;
      }
      return this.els[name];
    },
    // 곡 끝 처리: 소리가 끝나기 직전에 줄었다가 처음으로 돌아가 다시 커짐(끝이 가장 큰 소리에서 끊기므로)
    tick() {
      const a = this.els[this.name];
      if (!a || a.paused || a._looping) return;
      const dip = D.audio.musicLoopDipMs;
      if (a.currentTime < D.audio.music[this.name].loopEndSec - dip / 1000) return;
      a._looping = true;
      this.fade(a, 0, dip, () => {
        a.currentTime = 0;
        this.fade(a, this.target(), dip, () => { a._looping = false; });
      });
    },
    // 크기를 target 까지 ms 동안 서서히 바꿉니다
    fade(a, target, ms, done) {
      clearInterval(a._fade);
      const from = a.volume, t0 = performance.now();
      a._fade = setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / Math.max(1, ms));
        a.volume = Math.min(1, Math.max(0, from + (target - from) * k));
        if (k >= 1) { clearInterval(a._fade); if (done) done(); }
      }, 40);
    },
    shouldPlay() { return this.unlocked && !this.gamePaused && !this.focusLost && !this.stopped; },
    // 곡을 바꿉니다. restart 이면 같은 곡도 처음부터 다시 틀고, 앞 곡은 서서히 사라집니다.
    setTrack(name, restart = false) {
      const prev = this.name;
      this.name = name;
      this.stopped = false;
      if (prev && prev !== name && this.els[prev]) {
        const p = this.els[prev];
        p._looping = false;
        this.fade(p, 0, D.audio.musicFadeMs, () => { p.pause(); p.currentTime = 0; });
      }
      const a = this.ensure(name);
      if (a) a._looping = false;
      if (a && restart && (prev === name || a.paused)) { a.currentTime = 0; }
      this.sync();
    },
    // 지금 상태에 맞게 틀거나 멈춥니다
    sync() {
      const a = this.els[this.name];
      if (!a) return;
      if (this.shouldPlay()) {
        if (a.paused) { const p = a.play(); if (p && p.catch) p.catch(() => { /* 브라우저가 막으면 다음 입력 때 다시 시도 */ }); }
        this.fade(a, this.target(), D.audio.musicFadeMs);
      } else if (!this.stopped) {
        clearInterval(a._fade);
        a._looping = false;
        a.pause(); // 일시정지·창 가려짐: 위치를 그대로 두고 멈춤(재개하면 이어서 재생)
      }
    },
    unlock() {
      if (this.unlocked) { this.sync(); return; }
      this.unlocked = true;
      this.sync();
      setInterval(() => this.tick(), 100);
      // 다른 곡은 잠시 뒤에 미리 받아 둠(보스 등장 때 끊기지 않게)
      setTimeout(() => Object.keys(D.audio.music).forEach((n) => this.ensure(n)), 3000);
    },
    setGamePaused(v) { this.gamePaused = v; this.sync(); },
    setFocusLost(v) { this.focusLost = v; this.sync(); },
    // 게임 오버: 서서히 줄이고 멈춤
    stop() {
      const a = this.els[this.name];
      this.stopped = true;
      if (a) this.fade(a, 0, D.audio.musicStopFadeMs, () => a.pause());
    },
    applyMuted() { Object.values(this.els).forEach((a) => { a.muted = Sfx.muted; }); },
  };

  // 시작 화면은 페이지를 처음 열 때만 보여줍니다(다시 시작하면 바로 마법 선택).
  let titleShown = false;

  if (DEBUG) { window.__sfx = Sfx; window.__music = Music; } // ?debug 일 때만 소리 상태를 콘솔에서 확인

  const fmtTime = (ms) => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  class GameScene extends Phaser.Scene {
    constructor() {
      super('game');
    }

    create() {
      this.makeTextures();

      // 바닥: 화면에 고정하고 카메라 위치만큼 무늬를 밀어 움직임이 보이게 합니다.
      this.floor = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'floor')
        .setOrigin(0).setScrollFactor(0).setDepth(-10);
      this.telegraph = this.add.graphics().setDepth(-5); // 돌진·탄막 예고

      const P = D.player;
      this.player = this.physics.add.sprite(0, 0, 'player');
      this.player.body.setCircle(P.radius);

      // 상태: 'playing' | 'choosing'(마법·계약 선택) | 'over'(결과 화면)
      this.state = 'playing';
      // 진행 단계: 'run'(본편 3분) | 'boss'(보스전) | 'endless'(보스 처치 후 무한 모드)
      this.phase = 'run';
      this.clock = 0; // 실제로 진행된 플레이 시간(ms). 선택 화면에서는 멈춥니다.
      this.pactStacks = {};
      this.subWeapons = {}; // 보조무기 id → { params, nextAt, last }
      this.spellId = null;
      this.sp = null;        // 지금 메인 무기 수치(레벨·진화 반영)
      this.mainLevel = 1;
      this.mainOverride = null;
      this.orbitOrbs = [];
      this.novaEchoes = [];  // 초신성의 두 번째 폭발 대기
      this.hp = P.maxHp;
      this.recomputeStats();
      this.level = 1;
      this.xp = 0;
      this.pendingLevelUps = 0;
      this.pendingChests = 0;
      this.invincibleUntil = 0;
      this.kills = 0;
      this.score = 0;
      this.orbitAngle = 0;
      this.lastOrbitClock = 0;
      this.boss = null;
      this.bossKilled = false;
      this.endlessStart = 0;
      this.midbossQueue = D.spawn.midboss.atSec.map((s) => s * 1000);
      this.zones = []; // 화염 장판
      this.picker = null;
      this.pickerUi = [];
      this.panelUi = [];       // 일시정지·게임 종료 창
      this.panelKind = null;   // 'pause' | 'over' | null
      this.damageBySource = {}; // 무기별 누적 피해와 처치 수 { bolt: { dmg, kills }, ... }

      this.enemies = this.physics.add.group();
      this.bolts = this.physics.add.group();
      this.subShots = this.physics.add.group(); // 서리 파편
      this.enemyShots = this.physics.add.group();
      this.orbs = this.add.group();   // 경험치 구슬
      this.chests = this.add.group();
      this.items = this.add.group();  // 회복·자석

      this.cameras.main.startFollow(this.player);

      this.physics.add.collider(this.enemies, this.enemies); // 적끼리 겹치지 않게
      this.physics.add.overlap(this.player, this.enemies, this.onPlayerTouched, null, this);
      this.physics.add.overlap(this.player, this.enemyShots, this.onShotHit, null, this);
      this.physics.add.overlap(this.bolts, this.enemies, this.onBoltHit, null, this);
      this.physics.add.overlap(this.subShots, this.enemies, this.onFrostHit, null, this);

      this.nextSpawnAt = D.spawn.firstDelaySec * 1000;
      this.nextFireAt = 0;
      this.nextItemAt = D.items.spawnEverySec * 1000;
      this.lastFrameClock = 0;

      // 타격감: 처치 시 튀는 파편, 피해 숫자 개수
      this.sparks = this.add.particles(0, 0, 'spark', {
        speed: { min: 60, max: 200 }, lifespan: 350, scale: { start: 1.2, end: 0 }, alpha: { start: 1, end: 0 }, emitting: false,
      }).setDepth(8);
      this.damageTextCount = 0;

      this.setupInput();
      this.createHud();

      this.scale.on('resize', this.onResize, this);
      this.events.once('shutdown', () => {
        this.scale.off('resize', this.onResize, this);
        this.game.events.off('blur', this.onFocusLost, this);
        this.game.events.off('hidden', this.onFocusLost, this);
        this.game.events.off('focus', this.onFocusBack, this);
        this.game.events.off('visible', this.onFocusBack, this);
      });

      // 새 판은 항상 본편 음악을 처음부터. 일시정지에서 "다시 시작"을 눌러도 음악이 멈춘 채로 남지 않게 풀어 줌
      Music.gamePaused = false;
      Music.setTrack('main', true);

      if (titleShown) {
        this.openSpellChoice();
      } else {
        this.state = 'title';
        this.physics.pause();
        this.panelKind = 'title';
        this.buildPanel();
      }
    }

    // 시작 화면의 "시작하기": 마법 선택으로 넘어감
    startFromTitle() {
      if (this.state !== 'title' || this.panelKind !== 'title') return;
      titleShown = true;
      this.destroyPanel();
      this.panelKind = null;
      Sfx.play('pick');
      this.openSpellChoice();
    }

    // ---------- 도형 텍스처 (이미지로 교체 예정) ----------
    makeTextures() {
      if (this.textures.exists('player')) return;
      const g = this.make.graphics({ x: 0, y: 0, add: false });

      const circle = (key, r, color, outline) => {
        g.clear();
        g.fillStyle(color, 1).fillCircle(r + 1, r + 1, r);
        if (outline) g.lineStyle(2, outline, 1).strokeCircle(r + 1, r + 1, r - 1);
        g.generateTexture(key, r * 2 + 2, r * 2 + 2);
      };
      // 도트 그림(2026-12-02_sprites.js)을 w×h 크기 이미지로 만듭니다. 한 칸을 정수 배로 키워 가운데 놓습니다.
      // 이미지 크기를 예전 도형과 같게 두어 충돌 범위는 그대로입니다. 그림이 없으면 도형으로 대신합니다.
      const SPR = window.GAME_SPRITES || {};
      const pixel = (key, w, h = w, fallback = null) => {
        const sp = SPR[key];
        if (!sp) { if (fallback) fallback(); return; }
        const cols = Math.max(...sp.rows.map((r) => r.length));
        const rowsN = sp.rows.length;
        const px = Math.max(1, Math.floor(Math.min(w / cols, h / rowsN)));
        const ox = Math.floor((w - cols * px) / 2), oy = Math.floor((h - rowsN * px) / 2);
        g.clear();
        sp.rows.forEach((row, y) => {
          for (let x = 0; x < row.length; x++) {
            const color = sp.palette[row[x]];
            if (color === undefined) continue; // '.' 등 팔레트에 없는 글자는 투명
            g.fillStyle(color, 1).fillRect(ox + x * px, oy + y * px, px, px);
          }
        });
        g.generateTexture(key, w, h);
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST); // 확대해도 흐려지지 않게
      };
      const sizeOf = (r) => r * 2 + 2;

      pixel('player', sizeOf(D.player.radius), undefined, () => circle('player', D.player.radius, D.player.color, 0xffffff));
      pixel('bolt', sizeOf(D.spells.bolt.radius), undefined, () => circle('bolt', D.spells.bolt.radius, D.spells.bolt.color));
      pixel('orbit', sizeOf(D.spells.orbit.radius), undefined, () => circle('orbit', D.spells.orbit.radius, D.spells.orbit.color, 0xffffff));
      pixel('orb', sizeOf(D.xp.orbRadius), undefined, () => circle('orb', D.xp.orbRadius, D.xp.color));
      circle('spark', 3, 0xffffff);
      pixel('frost', 12, undefined, () => circle('frost', 5, D.subWeapons.frost.color, 0x5aa9e6));
      for (const [id, e] of Object.entries(D.enemies)) {
        pixel(`enemy-${id}`, sizeOf(e.radius), undefined,
          () => circle(`enemy-${id}`, e.radius, e.color, e.showBar ? 0xffffff : 0x1b1530));
      }
      const ring = D.enemies.boss.ring;
      pixel('shot', sizeOf(ring.radius), undefined, () => circle('shot', ring.radius, ring.color, 0xffffff));
      pixel('chest', 28, 25);

      // 회복 아이템: 흰 상자에 빨간 십자
      g.clear();
      g.fillStyle(0xf4f4f4, 1).fillRoundedRect(0, 0, 24, 24, 5);
      g.fillStyle(0xff4d5e, 1).fillRect(9, 4, 6, 16).fillRect(4, 9, 16, 6);
      g.generateTexture('item-heal', 24, 24);

      // 자석 아이템: 파란 상자에 U자 자석
      g.clear();
      g.fillStyle(0x3d5afe, 1).fillRoundedRect(0, 0, 24, 24, 5);
      g.lineStyle(4, 0xffffff, 1);
      g.beginPath(); g.arc(12, 11, 6, 0, Math.PI, false); g.strokePath();
      g.lineBetween(6, 11, 6, 5).lineBetween(18, 11, 18, 5);
      g.fillStyle(0xff4d5e, 1).fillRect(4, 3, 4, 4).fillRect(16, 3, 4, 4);
      g.generateTexture('item-magnet', 24, 24);

      // 바닥: 4 px 단위 돌바닥 무늬(항상 같은 무늬가 나오도록 고정된 계산으로 색을 고름)
      g.clear();
      const shades = [0x221a3d, 0x251c42, 0x1f1838, 0x28204a];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const h = (x * 73 + y * 151 + ((x * y) % 7) * 37) % 11;
          g.fillStyle(shades[h % shades.length], 1).fillRect(x * 4, y * 4, 4, 4);
        }
      }
      g.fillStyle(0x16112b, 1).fillRect(0, 0, 64, 2).fillRect(0, 32, 64, 2).fillRect(0, 0, 2, 32).fillRect(32, 32, 2, 32);
      g.generateTexture('floor', 64, 64);
      g.destroy();
    }

    // ---------- 입력 ----------
    setupInput() {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keys = this.input.keyboard.addKeys('W,A,S,D,SPACE,ENTER,ONE,TWO,THREE,ESC');
      this.input.keyboard.on('keydown', () => Sfx.unlock());
      this.drag = null;

      // 휴대폰 조작: 처음 누른 곳을 기준으로 드래그한 방향으로 이동
      this.stick = this.add.graphics().setScrollFactor(0).setDepth(20);

      this.input.on('pointerdown', (p, over) => {
        Sfx.unlock();
        // 일시정지 버튼과 창 안의 버튼은 이동·재시작으로 처리하지 않음
        if (over && (over.includes(this.pauseBtn) || over.some((o) => o.isPanelButton))) return;
        if (this.state === 'over') { this.tryRestart(); return; }
        if (this.state !== 'playing' || this.drag) return; // 첫 번째 손가락만 사용
        this.drag = { id: p.id, x: p.x, y: p.y, dx: 0, dy: 0 };
      });
      this.input.on('pointermove', (p) => {
        if (!this.drag || p.id !== this.drag.id) return;
        this.drag.dx = p.x - this.drag.x;
        this.drag.dy = p.y - this.drag.y;
      });
      const release = (p) => { if (this.drag && p.id === this.drag.id) this.drag = null; };
      this.input.on('pointerup', release);
      this.input.on('pointerupoutside', release);

      // 창이 포커스를 잃으면 눌린 키와 드래그를 초기화
      // 창이 포커스를 잃거나 탭이 숨겨지면 입력을 초기화하고, 플레이 중이면 일시정지
      this.game.events.on('blur', this.onFocusLost, this);
      this.game.events.on('hidden', this.onFocusLost, this);
      this.game.events.on('focus', this.onFocusBack, this);
      this.game.events.on('visible', this.onFocusBack, this);
    }

    resetInput() {
      this.input.keyboard.resetKeys();
      this.drag = null;
      if (this.stick) this.stick.clear();
    }

    readMoveDirection() {
      const c = this.cursors, k = this.keys;
      let x = 0, y = 0;
      if (c.left.isDown || k.A.isDown) x -= 1;
      if (c.right.isDown || k.D.isDown) x += 1;
      if (c.up.isDown || k.W.isDown) y -= 1;
      if (c.down.isDown || k.S.isDown) y += 1;

      if (x === 0 && y === 0 && this.drag) {
        const len = Math.hypot(this.drag.dx, this.drag.dy);
        if (len >= D.input.dragDeadzone) { x = this.drag.dx; y = this.drag.dy; }
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 }; // 대각선도 같은 속도
    }

    drawStick() {
      this.stick.clear();
      if (!this.drag) return;
      const { x, y, dx, dy } = this.drag;
      const max = 50;
      const len = Math.hypot(dx, dy);
      const k = len > max ? max / len : 1;
      this.stick.lineStyle(2, 0xffffff, 0.35).strokeCircle(x, y, max);
      this.stick.fillStyle(0xffffff, 0.35).fillCircle(x + dx * k, y + dy * k, 18);
    }

    // ---------- 매 프레임 ----------
    update(time, delta) {
      const JustDown = Phaser.Input.Keyboard.JustDown;
      if (JustDown(this.keys.ESC)) {
        if (this.panelKind === 'settings') this.closeSettings();
        else if (this.state === 'playing') this.openPause();
        else if (this.state === 'paused') this.closePause();
      }
      if (this.state === 'title') {
        if (this.panelKind === 'title' && (JustDown(this.keys.SPACE) || JustDown(this.keys.ENTER))) this.startFromTitle();
        return;
      }
      if (this.state === 'paused') return;
      if (this.state === 'over') {
        if (JustDown(this.keys.SPACE) || JustDown(this.keys.ENTER)) this.tryRestart();
        return;
      }
      if (this.state === 'choosing') {
        ['ONE', 'TWO', 'THREE'].forEach((name, i) => { if (JustDown(this.keys[name])) this.pick(i); });
        return;
      }

      this.clock += Math.min(delta, 100);
      const dt = (this.clock - this.lastFrameClock) / 1000;
      this.lastFrameClock = this.clock;

      if (this.phase === 'run' && this.clock >= D.spawn.runSec * 1000) this.startBossPhase();

      const dir = this.readMoveDirection();
      const speed = D.player.speed * this.stats.speedMul;
      this.player.setVelocity(dir.x * speed, dir.y * speed);
      if (dir.x !== 0) this.player.setFlipX(dir.x < 0); // 그림은 오른쪽을 봄
      this.player.angle = dir.x || dir.y ? Math.sin(this.clock / 80) * 6 : 0;
      this.drawStick();

      const cam = this.cameras.main;
      this.floor.setTilePosition(cam.scrollX, cam.scrollY);

      this.updateEnemies();
      this.updateEnemyShots();
      this.updateSpawns();
      this.updateSpell();
      this.updateSubWeapons();
      this.collectOrbs(dt);
      this.updateItems();
      this.updateHud();

      if (this.pendingChests > 0 || this.pendingLevelUps > 0) this.openNextChoice();
    }

    // 플레이어가 주는 피해 배율: 공격력 × (체력 절반 이하일 때 추가 공격력)
    outMul() {
      const low = this.hp <= this.maxHp * 0.5 ? 1 + this.stats.lowHpBonus : 1;
      return this.stats.damageMul * low;
    }

    // ---------- 진행 단계 ----------
    startBossPhase() {
      this.phase = 'boss';
      this.boss = this.spawnEnemy(D.spawn.boss.type, true);
      this.announce(`${D.enemies[D.spawn.boss.type].name} 출현!`, '#ff7bb5');
      this.cameras.main.shake(D.feel.bossShake.ms, D.feel.bossShake.intensity);
      Sfx.play('warn');
      Music.setTrack('boss'); // 본편 음악이 사라지고 보스전 음악이 시작
    }

    onBossKilled() {
      this.bossKilled = true;
      this.phase = 'endless';
      this.endlessStart = this.clock;
      this.boss = null;
      this.midbossQueue = [this.clock + D.endless.midbossEverySec * 1000];
      this.announce('클리어!\n이제부터 무한 모드', '#ffe066');
      this.cameras.main.shake(D.feel.bossShake.ms, D.feel.bossShake.intensity);
      Sfx.play('clear');
      Music.setTrack('endless'); // 보스를 쓰러뜨리면 무한 모드 음악
    }

    endlessStep() {
      if (this.phase !== 'endless') return 0;
      return 1 + Math.floor((this.clock - this.endlessStart) / 1000 / D.endless.rampEverySec);
    }

    // ---------- 적 ----------
    currentSpawnInterval() {
      if (this.phase === 'boss') return D.spawn.boss.spawnIntervalSec;
      if (this.phase === 'endless') {
        const E = D.endless;
        const t = Phaser.Math.Clamp((this.clock - this.endlessStart) / 1000 / E.spawnIntervalRampSec, 0, 1);
        return Phaser.Math.Linear(E.spawnIntervalStartSec, E.spawnIntervalMinSec, t);
      }
      const S = D.spawn;
      const t = Phaser.Math.Clamp(this.clock / 1000 / S.runSec, 0, 1);
      return Phaser.Math.Linear(S.intervalStartSec, S.intervalEndSec, t);
    }

    pickEnemyType() {
      const sec = this.clock / 1000;
      const rows = D.spawn.table.filter((r) => sec >= r.fromSec);
      let roll = Math.random() * rows.reduce((sum, r) => sum + r.weight, 0);
      for (const r of rows) {
        roll -= r.weight;
        if (roll < 0) return r.type;
      }
      return rows[0].type;
    }

    updateSpawns() {
      if (this.clock >= this.nextSpawnAt) {
        this.spawnEnemy(this.pickEnemyType());
        this.nextSpawnAt = this.clock + this.currentSpawnInterval() * 1000;
      }
      if (this.midbossQueue.length && this.clock >= this.midbossQueue[0]) {
        this.midbossQueue.shift();
        if (this.phase === 'endless') this.midbossQueue.push(this.clock + D.endless.midbossEverySec * 1000);
        if (this.phase !== 'boss') {
          // 무한 모드에서는 extraMidbossEverySteps 단계마다 한 번에 나오는 수가 1마리씩 늘어남
          const count = 1 + Math.floor(this.endlessStep() / D.endless.extraMidbossEverySteps);
          for (let i = 0; i < count; i++) this.spawnEnemy(D.spawn.midboss.type, true);
          const name = D.enemies[D.spawn.midboss.type].name;
          this.announce(count > 1 ? `${name} ${count}마리 출현!` : `${name} 출현!`, '#ff9dbb');
          Sfx.play('warn');
        }
      }
    }

    // 화면 밖 출현 위치. 마법사가 움직이는 중이면 aheadChance 확률로 진행 방향 앞쪽 가장자리에서 나옵니다.
    // (한 방향으로 계속 도망가도 앞에서 적이 나오게 함)
    offscreenPoint(radius, forceAhead = false) {
      const v = this.cameras.main.worldView;
      const m = D.spawn.offscreenMargin + radius;
      const R = Phaser.Math.FloatBetween;
      const vel = this.player.body.velocity;
      if (Math.hypot(vel.x, vel.y) > 10 && (forceAhead || Math.random() < D.spawn.aheadChance)) {
        // 앞쪽 출현은 진행 경로 근처(화면 폭·높이의 aheadSpread 비율 안)에서 나와 길을 막습니다.
        const k = D.spawn.aheadSpread;
        const px = this.player.x, py = this.player.y;
        if (Math.abs(vel.x) > Math.abs(vel.y)) {
          return { x: vel.x > 0 ? v.right + m : v.left - m, y: py + R(-k, k) * v.height };
        }
        return { x: px + R(-k, k) * v.width, y: vel.y > 0 ? v.bottom + m : v.top - m };
      }
      switch (Phaser.Math.Between(0, 3)) { // 0 위, 1 아래, 2 왼쪽, 3 오른쪽
        case 0: return { x: R(v.left, v.right), y: v.top - m };
        case 1: return { x: R(v.left, v.right), y: v.bottom + m };
        case 2: return { x: v.left - m, y: R(v.top, v.bottom) };
        default: return { x: v.right + m, y: R(v.top, v.bottom) };
      }
    }

    spawnEnemy(typeId, force = false) {
      const cap = this.phase === 'endless' ? D.endless.maxEnemies : D.spawn.maxEnemies;
      if (!force && this.enemies.countActive() >= cap) return null;
      const type = D.enemies[typeId];
      const { x, y } = this.offscreenPoint(type.radius);
      const e = this.enemies.create(x, y, `enemy-${typeId}`);
      e.body.setCircle(type.radius);
      e.data_ = type;

      // 본편 동안 점점 강해지고(보스 제외), 무한 모드에서는 그 위에 단계별 배율이 더 곱해집니다.
      const RP = D.spawn.ramp, E = D.endless, step = this.endlessStep();
      const t = type.isBoss ? 0 : Phaser.Math.Clamp(this.clock / 1000 / D.spawn.runSec, 0, 1);
      e.maxHp = type.hp * (1 + RP.hpPerRun * t) * (step ? E.hpGrowthPerStep ** step : 1);
      e.hp = e.maxHp;
      // 무한 모드 속도 증가는 일반 적만(중간 보스·보스까지 빨라지면 피할 수 없음)
      const endlessSpeed = step && !type.showBar ? Math.min(E.maxSpeedMul, 1 + E.speedMulPerStep * step) : 1;
      const speedT = type.showBar ? 0 : t; // 보스·중간 보스는 본편 동안 빨라지지 않음(마법사보다 느리게)
      e.speedMul = (1 + RP.speedPerRun * speedT) * endlessSpeed;
      e.contactDamage = type.contactDamage * (step ? 1 + E.damageMulPerStep * step : 1);
      e.scoreValue = type.score * (step ? E.scoreMul : 1);
      e.xpValue = type.xp * (1 + RP.xpPerRun * t); // 후반 적은 경험치를 더 줌(보스는 t = 0)

      e.mode = 'chase';
      e.nextDashAt = this.clock + 1000;
      e.nextOrbitHitAt = 0;
      e.wobble = Math.random() * TAU; // 흔들림 시작 위치(적마다 다르게)
      e.flashUntil = 0;
      e.stunUntil = 0;
      e.slowUntil = 0;
      e.vulnUntil = 0;
      if (type.ring) e.nextRingAt = this.clock + type.ring.everySec * 1000;
      return e;
    }

    updateEnemies() {
      this.telegraph.clear();
      const player = this.player;
      const leash2 = D.spawn.leashDist ** 2, bossLeash2 = D.spawn.bossLeashDist ** 2;
      for (const e of this.enemies.getChildren()) {
        const t = e.data_;
        const dash = t.dash;
        this.updateTint(e);
        // 도트 그림 움직임: 마법사 쪽을 보고, 좌우로 살짝 흔들림(보스는 덜). 충돌 범위에는 영향 없음
        e.setFlipX(player.x < e.x);
        e.angle = Math.sin(this.clock / 140 + e.wobble) * (t.showBar ? 3 : 7);

        // 너무 멀어진 적은 마법사 앞쪽 화면 밖으로 다시 옮김(멀리 도망가서 따돌리지 못하게)
        // 보스·중간 보스는 더 가까운 거리에서, 항상 진행 방향 앞쪽으로 옮김
        if ((e.x - player.x) ** 2 + (e.y - player.y) ** 2 > (t.showBar ? bossLeash2 : leash2)) {
          const p = this.offscreenPoint(t.radius, !!t.showBar);
          e.body.reset(p.x, p.y);
          if (e.mode !== 'chase') { e.mode = 'chase'; e.nextDashAt = this.clock + 1000; }
        }

        if (this.clock < e.stunUntil) { e.setVelocity(0, 0); continue; } // 기절
        const slow = this.clock < e.slowUntil ? e.slowMul : 1;
        const mul = this.stats.enemySpeedMul * e.speedMul * slow;

        if (t.ring && e.mode === 'chase') this.updateRing(e);

        if (t.behavior === 'charge') {
          if (e.mode === 'windup') {
            // 보통은 멈춰서 예고하지만, moveDuringWindup 이면 예고 중에도 계속 쫓아옴(방향은 이미 고정)
            if (dash.moveDuringWindup) this.physics.moveToObject(e, player, this.chaseSpeed(e, mul));
            else e.setVelocity(0, 0);
            const len = dash.speed * mul * dash.dashSec;
            this.telegraph.lineStyle(Math.max(4, t.radius), 0xff4d4d, 0.35)
              .lineBetween(e.x, e.y, e.x + e.dashDir.x * len, e.y + e.dashDir.y * len);
            if (this.clock >= e.modeUntil) {
              e.mode = 'dash';
              e.modeUntil = this.clock + dash.dashSec * 1000;
            }
            continue;
          }
          if (e.mode === 'dash') {
            if (this.clock < e.modeUntil) {
              e.setVelocity(e.dashDir.x * dash.speed * mul, e.dashDir.y * dash.speed * mul);
              continue;
            }
            e.nextDashAt = this.clock + dash.cooldownSec * 1000;
            if (dash.recoverSec) { // 돌진 뒤 잠시 멈춤(빈틈)
              e.mode = 'recover';
              e.modeUntil = this.clock + dash.recoverSec * 1000;
            } else {
              e.mode = 'chase';
            }
          }
          if (e.mode === 'recover') {
            if (this.clock < e.modeUntil) { e.setVelocity(0, 0); continue; }
            e.mode = 'chase';
          }
          const dist = Phaser.Math.Distance.Between(e.x, e.y, player.x, player.y);
          if (this.clock >= e.nextDashAt && dist <= dash.triggerDist) {
            // 멈춰서 붉게 변하고 예고선을 보여준 뒤, 그 방향으로 돌진합니다.
            e.mode = 'windup';
            e.modeUntil = this.clock + dash.windupSec * 1000;
            e.dashDir = { x: (player.x - e.x) / (dist || 1), y: (player.y - e.y) / (dist || 1) };
            if (!dash.moveDuringWindup) e.setVelocity(0, 0);
            continue;
          }
        }
        this.physics.moveToObject(e, player, this.chaseSpeed(e, mul));
      }
    }

    // 추격 속도. 보스·중간 보스는 catchUp.dist 보다 멀면 catchUp.mul 배로 빨라져 따라붙음
    chaseSpeed(e, mul) {
      const t = e.data_, p = this.player;
      let speed = t.speed * mul;
      if (t.catchUp && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 > t.catchUp.dist ** 2) speed *= t.catchUp.mul;
      return speed;
    }

    // 적 색: 맞은 직후 흰색 > 돌진 예고 빨강 > 기절 노랑 > 둔화 하늘색
    updateTint(e) {
      if (this.clock < e.flashUntil) return;
      if (e.mode === 'windup') e.setTint(0xff6060);
      else if (this.clock < e.stunUntil) e.setTint(0xfff36b);
      else if (this.clock < e.slowUntil) e.setTint(0x9fd8ff);
      else if (e.isTinted) e.clearTint();
    }

    // 보스 원형 탄막: 발사 직전 warnSec 동안 커지는 고리로 예고합니다.
    updateRing(e) {
      const R = e.data_.ring;
      const left = e.nextRingAt - this.clock;
      if (left <= R.warnSec * 1000 && left > 0) {
        const p = 1 - left / (R.warnSec * 1000);
        this.telegraph.lineStyle(4, R.color, 0.8).strokeCircle(e.x, e.y, e.data_.radius + 6 + p * 30);
      }
      if (left > 0) return;
      e.nextRingAt = this.clock + R.everySec * 1000;
      const offset = Math.random() * TAU;
      for (let i = 0; i < R.count; i++) {
        const a = offset + (i * TAU) / R.count;
        const s = this.enemyShots.create(e.x, e.y, 'shot');
        s.body.setCircle(R.radius);
        s.setVelocity(Math.cos(a) * R.speed, Math.sin(a) * R.speed);
        s.damage = R.damage;
        s.expireAt = this.clock + R.lifeSec * 1000;
      }
    }

    updateEnemyShots() {
      for (const s of this.enemyShots.getChildren().slice()) {
        if (this.clock >= s.expireAt) s.destroy();
      }
    }

    // source: 피해를 준 무기('bolt', 'orbit', 'nova', 'chain', 'frost', 'flame'). 무기별 피해표에 씁니다.
    damageEnemy(enemy, amount, source = 'etc') {
      if (!enemy.active) return;
      const vuln = this.clock < enemy.vulnUntil ? enemy.vulnMul : 1; // 얼음 취약
      // 피해표에는 적의 남은 체력까지만 셈(넘친 피해 제외)
      const rec = this.damageBySource[source] || (this.damageBySource[source] = { dmg: 0, kills: 0 });
      rec.dmg += Math.max(0, Math.min(enemy.hp, amount * vuln));
      enemy.hp -= amount * vuln;
      enemy.setTintFill(0xffffff);
      enemy.flashUntil = this.clock + 60;
      this.showDamage(enemy.x, enemy.y - enemy.data_.radius, amount * vuln);
      if (enemy.hp > 0) { Sfx.play('hit'); return; }

      const t = enemy.data_;
      // 처치 효과: 적 색의 파편이 튐(보스·중간 보스는 크게)
      this.sparks.setParticleTint(t.color);
      this.sparks.explode(t.showBar ? D.feel.bigSparks : D.feel.sparks, enemy.x, enemy.y);
      Sfx.play('kill');
      rec.kills += 1;
      this.kills += 1;
      this.score += Math.round(enemy.scoreValue);
      if (this.stats.killHeal > 0) this.hp = Math.min(this.maxHp, this.hp + this.stats.killHeal);
      if (t.xp > 0) {
        const orb = this.orbs.create(enemy.x, enemy.y, 'orb');
        orb.value = enemy.xpValue;
      }
      if (t.dropsChest) {
        this.chests.create(enemy.x, enemy.y, 'chest').setDepth(3);
        this.floatText(enemy.x, enemy.y - 30, '상자!', '#ffd166');
      }
      const wasBoss = t.isBoss;
      enemy.destroy();
      if (wasBoss) this.onBossKilled();
    }

    findNearestEnemy(maxDist, px = this.player.x, py = this.player.y, exclude = null) {
      let best = null, bestD = maxDist * maxDist;
      for (const e of this.enemies.getChildren()) {
        if (exclude && exclude.has(e)) continue;
        const d = (e.x - px) ** 2 + (e.y - py) ** 2;
        if (d <= bestD) { best = e; bestD = d; }
      }
      return best;
    }

    // ---------- 공격 마법(메인 무기) ----------
    openSpellChoice() {
      const ids = Object.keys(D.spells);
      const cards = ids.map((id) => ({
        title: D.spells[id].name,
        tag: '공격 마법',
        tagColor: '#ffe9a3',
        fill: 0x2a2350,
        stroke: D.spells[id].color,
        lines: [
          { text: D.spells[id].desc, color: '#ffffff' },
          { text: spellLine(id, spellAt(id, 1)), color: '#c9c2e8' },
        ],
      }));
      const best = store.get('witch.best', 0);
      this.openPicker(best > 0 ? `이번 판의 마법을 고르세요\n최고 점수 ${best}` : '이번 판의 마법을 고르세요',
        cards, (i) => this.setSpell(ids[i]));
    }

    setSpell(id) {
      this.spellId = id;
      this.refreshSpell();
    }

    // 메인 무기 수치를 레벨·진화에 맞춰 다시 정하고, 회전 구체 개수를 맞춥니다.
    refreshSpell() {
      if (!this.spellId) { this.sp = null; return; }
      this.sp = this.mainOverride
        ? { ...D.spells[this.spellId], ...this.mainOverride }
        : spellAt(this.spellId, this.mainLevel);
      if (this.spellId === 'orbit') {
        while (this.orbitOrbs.length < this.sp.count) {
          this.orbitOrbs.push(this.add.image(this.player.x, this.player.y, 'orbit').setDepth(6));
        }
        while (this.orbitOrbs.length > this.sp.count) this.orbitOrbs.pop().destroy();
      }
    }

    updateSpell() {
      if (this.spellId === 'bolt') this.updateBolt();
      else if (this.spellId === 'orbit') this.updateOrbit();
      else if (this.spellId === 'nova') this.updateNova();
    }

    // 사거리 안에서 가까운 적부터 최대 count 명
    nearestEnemies(maxDist, count) {
      const r2 = maxDist * maxDist, px = this.player.x, py = this.player.y;
      return this.enemies.getChildren()
        .map((e) => [e, (e.x - px) ** 2 + (e.y - py) ** 2])
        .filter(([, d]) => d <= r2)
        .sort((a, b) => a[1] - b[1])
        .slice(0, count)
        .map(([e]) => e);
    }

    updateBolt() {
      const B = this.sp;
      const area = this.stats.areaMul; // 마법 크기: 탄 크기만 키우고 사거리는 그대로
      const range = B.range;
      if (this.clock >= this.nextFireAt) {
        const targets = this.nearestEnemies(range, B.count || 1);
        if (targets.length) { // 사거리 안에 적이 없으면 쏘지 않음
          for (const target of targets) {
            const b = this.bolts.create(this.player.x, this.player.y, 'bolt');
            b.setScale(area);
            b.body.setCircle(D.spells.bolt.radius);
            this.physics.moveToObject(b, target, B.speed);
            b.expireAt = this.clock + (range / B.speed) * 1000;
            b.sp = B;
            b.hitSet = new Set();
            b.pierceLeft = B.pierce || 0;
          }
          this.nextFireAt = this.clock + B.cooldownSec * this.stats.cooldownMul * 1000;
        }
      }
      for (const b of this.bolts.getChildren().slice()) {
        if (this.clock >= b.expireAt) b.destroy();
      }
    }

    onBoltHit(bolt, enemy) {
      if (!bolt.active || !enemy.active || bolt.hitSet.has(enemy)) return;
      bolt.hitSet.add(enemy);
      const B = bolt.sp;
      const dmg = B.damage * this.outMul();
      const x = enemy.x, y = enemy.y;
      this.damageEnemy(enemy, dmg, 'bolt');
      if (B.blastRadius) this.blast(x, y, B.blastRadius * this.stats.areaMul, dmg * B.blastMul, enemy);
      if (bolt.pierceLeft > 0) bolt.pierceLeft -= 1; // 비전 포격: 관통
      else bolt.destroy();
    }

    // 비전 포격: 맞힌 자리의 작은 폭발(맞은 적은 제외)
    blast(x, y, r, dmg, skip) {
      const ring = this.add.circle(x, y, r, D.spells.bolt.color, 0.25).setDepth(4).setScale(0.4);
      this.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 200, onComplete: () => ring.destroy() });
      for (const e of this.enemies.getChildren().slice()) {
        if (e === skip) continue;
        const reach = r + e.data_.radius;
        if ((e.x - x) ** 2 + (e.y - y) ** 2 <= reach * reach) this.damageEnemy(e, dmg, 'bolt');
      }
    }

    updateOrbit() {
      const O = this.sp;
      const r = O.orbitRadius; // 도는 반경은 레벨·진화로만 정함
      // 마법 크기는 구체 크기를 키우되 최대 maxSizeMul 배까지(구체가 이어져 벽이 되지 않게)
      const size = Math.min(this.stats.areaMul, D.spells.orbit.maxSizeMul);
      const orbR = O.radius * size;
      // 공격 주기 계약은 회전 속도에도 적용합니다(주기 −25% → 회전 속도 1/0.75배).
      // 각도를 누적해서, 계약으로 속도가 바뀌어도 구체가 튀지 않게 합니다.
      const dt = (this.clock - this.lastOrbitClock) / 1000;
      this.lastOrbitClock = this.clock;
      this.orbitAngle = (this.orbitAngle + dt * Phaser.Math.DegToRad(O.degPerSec) / this.stats.cooldownMul) % TAU;
      const n = this.orbitOrbs.length;
      this.orbitOrbs.forEach((o, i) => {
        const a = this.orbitAngle + (i * TAU) / n;
        o.setPosition(this.player.x + Math.cos(a) * r, this.player.y + Math.sin(a) * r).setScale(size);
      });
      for (const e of this.enemies.getChildren().slice()) {
        if (!e.active || this.clock < e.nextOrbitHitAt) continue;
        const rr = (orbR + e.data_.radius) ** 2;
        if (this.orbitOrbs.some((o) => (o.x - e.x) ** 2 + (o.y - e.y) ** 2 <= rr)) {
          e.nextOrbitHitAt = this.clock + O.rehitSec * this.stats.cooldownMul * 1000;
          this.damageEnemy(e, O.damage * this.outMul(), 'orbit');
        }
      }
      if (O.blockShots) { // 별의 수호진: 구체에 닿은 적 탄을 없앰
        const sr = (orbR + D.enemies.boss.ring.radius) ** 2;
        for (const s of this.enemyShots.getChildren().slice()) {
          if (this.orbitOrbs.some((o) => (o.x - s.x) ** 2 + (o.y - s.y) ** 2 <= sr)) s.destroy();
        }
      }
    }

    updateNova() {
      const N = this.sp;
      // 초신성: 같은 자리에서 한 번 더 폭발
      this.novaEchoes = this.novaEchoes.filter((ec) => {
        if (this.clock < ec.at) return true;
        this.novaPulse(ec.x, ec.y, ec.r, ec.dmg);
        return false;
      });
      if (this.clock < this.nextFireAt) return;
      this.nextFireAt = this.clock + N.cooldownSec * this.stats.cooldownMul * 1000;
      const r = N.radius * this.stats.areaMul;
      const px = this.player.x, py = this.player.y;
      const dmg = N.damage * this.outMul();
      this.novaPulse(px, py, r, dmg);
      if (N.echoDelaySec) this.novaEchoes.push({ at: this.clock + N.echoDelaySec * 1000, x: px, y: py, r, dmg: dmg * N.echoMul });
    }

    novaPulse(px, py, r, dmg) {
      const color = D.spells.nova.color;
      const ring = this.add.circle(px, py, r, color, 0.2).setStrokeStyle(3, color, 0.9).setDepth(4).setScale(0.5);
      this.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 300, onComplete: () => ring.destroy() });
      for (const e of this.enemies.getChildren().slice()) {
        const reach = r + e.data_.radius;
        if ((e.x - px) ** 2 + (e.y - py) ** 2 <= reach * reach) this.damageEnemy(e, dmg, 'nova');
      }
    }

    // ---------- 보조무기 ----------
    updateSubWeapons() {
      for (const [id, sw] of Object.entries(this.subWeapons)) {
        const w = sw.params;
        if (id === 'flame' && w.trail) { this.updateFlameTrail(sw); continue; }
        if (this.clock < sw.nextAt) continue;
        let fired = true;
        if (id === 'chain') fired = this.fireChain(w);
        else if (id === 'frost') this.fireFrost(w);
        else if (id === 'flame') this.placeFlame(w, this.player.x, this.player.y);
        if (fired) sw.nextAt = this.clock + w.cooldownSec * this.stats.cooldownMul * 1000;
      }
      for (const s of this.subShots.getChildren().slice()) {
        if (this.clock >= s.expireAt) s.destroy();
      }
      this.updateZones();
    }

    // 번개 사슬: 가장 가까운 적부터 chainRange 안의 다음 적으로 chains 명까지 튑니다.
    fireChain(w) {
      const area = this.stats.areaMul; // 번개는 크기가 없어 튀는 거리만 늘어남(사거리는 그대로)
      let cur = this.findNearestEnemy(w.range);
      if (!cur) return false; // 사거리 안에 적이 없으면 쏘지 않고 다음 프레임에 다시 확인
      const hit = new Set();
      const pts = [[this.player.x, this.player.y]];
      while (cur && hit.size < w.chains) {
        hit.add(cur);
        pts.push([cur.x, cur.y]);
        cur = this.findNearestEnemy(w.chainRange * area, cur.x, cur.y, hit);
      }
      this.drawLightning(pts, D.subWeapons.chain.color);
      for (const e of hit) {
        if (w.stunSec && !e.data_.showBar) e.stunUntil = this.clock + w.stunSec * 1000; // 보스·중간 보스는 기절 안 함
        this.damageEnemy(e, w.damage * this.outMul(), 'chain');
      }
      return true;
    }

    drawLightning(pts, color) {
      const g = this.add.graphics().setDepth(7);
      g.lineStyle(3, color, 1);
      for (let i = 1; i < pts.length; i++) {
        const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
        const mx = (x1 + x2) / 2 + Phaser.Math.Between(-12, 12);
        const my = (y1 + y2) / 2 + Phaser.Math.Between(-12, 12);
        g.lineBetween(x1, y1, mx, my).lineBetween(mx, my, x2, y2);
      }
      this.tweens.add({ targets: g, alpha: 0, duration: 250, onComplete: () => g.destroy() });
    }

    // 서리 파편: count 방향으로 관통 파편을 쏘고, 맞은 적을 둔화(진화 시 취약)시킵니다.
    fireFrost(w) {
      const area = this.stats.areaMul;
      const offset = Math.random() * TAU;
      for (let i = 0; i < w.count; i++) {
        const a = offset + (i * TAU) / w.count;
        const s = this.subShots.create(this.player.x, this.player.y, 'frost');
        s.setScale(area); // 마법 크기: 파편 크기만 키우고 날아가는 거리는 그대로
        s.body.setCircle(5);
        s.setVelocity(Math.cos(a) * w.speed, Math.sin(a) * w.speed);
        s.expireAt = this.clock + (w.range / w.speed) * 1000;
        s.params = w;
        s.hitSet = new Set();
      }
    }

    onFrostHit(shot, enemy) {
      if (!shot.active || !enemy.active || shot.hitSet.has(enemy)) return;
      shot.hitSet.add(enemy); // 같은 파편은 같은 적을 한 번만 맞힘
      const w = shot.params;
      enemy.slowUntil = this.clock + w.slowSec * 1000;
      enemy.slowMul = 1 - w.slow;
      if (w.vulnSec) {
        enemy.vulnUntil = this.clock + w.vulnSec * 1000;
        enemy.vulnMul = w.vulnMul;
      }
      this.damageEnemy(enemy, w.damage * this.outMul(), 'frost');
    }

    // 화염 장판: 그 자리에 불길을 남기고 tickSec 마다 안의 적에게 피해
    placeFlame(w, x, y) {
      const r = w.radius * this.stats.areaMul;
      const color = D.subWeapons.flame.color;
      this.zones.push({
        x, y, r, damage: w.damage, tickMs: w.tickSec * 1000,
        nextTickAt: this.clock, expireAt: this.clock + w.durationSec * 1000, lifeMs: w.durationSec * 1000,
        gfx: this.add.circle(x, y, r, color, 0.22).setStrokeStyle(2, color, 0.6).setDepth(-4),
      });
    }

    updateFlameTrail(sw) {
      const w = sw.params, p = this.player;
      if (!sw.last || Phaser.Math.Distance.Between(p.x, p.y, sw.last.x, sw.last.y) >= w.trailSpacing) {
        this.placeFlame(w, p.x, p.y);
        sw.last = { x: p.x, y: p.y };
      }
    }

    updateZones() {
      this.zones = this.zones.filter((z) => {
        const left = z.expireAt - this.clock;
        if (left <= 0) { z.gfx.destroy(); return false; }
        z.gfx.setAlpha(Math.min(1, left / 500));
        if (this.clock >= z.nextTickAt) {
          z.nextTickAt += z.tickMs;
          for (const e of this.enemies.getChildren().slice()) {
            const reach = z.r + e.data_.radius;
            if ((e.x - z.x) ** 2 + (e.y - z.y) ** 2 <= reach * reach) this.damageEnemy(e, z.damage * this.outMul(), 'flame');
          }
        }
        return true;
      });
    }

    // ---------- 경험치와 레벨업 ----------
    xpNeeded() {
      return D.xp.needBase + D.xp.needPerLevel * (this.level - 1);
    }

    collectOrbs(dt) {
      const r2 = (D.xp.pickupRadius * this.stats.pickupMul) ** 2;
      const px = this.player.x, py = this.player.y;
      const pull = D.items.types.magnet.pullSpeed * dt;
      for (const o of this.orbs.getChildren().slice()) {
        if (o.magnet) { // 자석에 끌려오는 구슬
          const d = Math.hypot(px - o.x, py - o.y) || 1;
          const step = Math.min(pull, d);
          o.x += ((px - o.x) / d) * step;
          o.y += ((py - o.y) / d) * step;
        }
        if ((o.x - px) ** 2 + (o.y - py) ** 2 <= r2) {
          this.gainXp(o.value);
          o.destroy();
        }
      }
    }

    gainXp(amount) {
      this.xp += amount * this.stats.xpMul;
      // 한 번에 여러 레벨이 오르면 선택 화면을 차례로 보여주고, 남는 경험치는 이월합니다.
      while (this.xp >= this.xpNeeded()) {
        this.xp -= this.xpNeeded();
        this.level += 1;
        this.pendingLevelUps += 1;
      }
    }

    // ---------- 상자와 맵 아이템 ----------
    updateItems() {
      const px = this.player.x, py = this.player.y;

      const cr2 = D.chest.pickupRadius ** 2;
      for (const c of this.chests.getChildren().slice()) {
        if ((c.x - px) ** 2 + (c.y - py) ** 2 <= cr2) {
          c.destroy();
          this.pendingChests += 1; // 프레임 끝에서 계약 선택 화면을 엽니다
        }
      }

      const I = D.items;
      if (this.clock >= this.nextItemAt) {
        this.nextItemAt = this.clock + I.spawnEverySec * 1000;
        if (this.items.getLength() < I.maxOnMap) this.spawnItem();
      }
      const ir2 = I.pickupRadius ** 2;
      for (const it of this.items.getChildren().slice()) {
        const left = it.expireAt - this.clock;
        if (left <= 0) { it.destroy(); continue; }
        it.setAlpha(left < I.blinkLastSec * 1000 && Math.floor(this.clock / 150) % 2 ? 0.3 : 1);
        if ((it.x - px) ** 2 + (it.y - py) ** 2 <= ir2) {
          this.useItem(it.kind, it.x, it.y);
          it.destroy();
        }
      }
    }

    spawnItem() {
      const I = D.items;
      const entries = Object.entries(I.types);
      let roll = Math.random() * entries.reduce((sum, [, t]) => sum + t.weight, 0);
      let kind = entries[0][0];
      for (const [id, t] of entries) {
        roll -= t.weight;
        if (roll < 0) { kind = id; break; }
      }
      const a = Math.random() * TAU;
      const d = Phaser.Math.FloatBetween(I.minDist, I.maxDist);
      const it = this.items.create(this.player.x + Math.cos(a) * d, this.player.y + Math.sin(a) * d, `item-${kind}`);
      it.setDepth(3);
      it.kind = kind;
      it.expireAt = this.clock + I.lifeSec * 1000;
      return it;
    }

    useItem(kind, x, y) {
      const T = D.items.types[kind];
      Sfx.play('item');
      if (kind === 'heal') {
        const before = this.hp;
        this.hp = Math.min(this.maxHp, this.hp + T.amount);
        this.floatText(x, y - 20, `+${this.hp - before} HP`, '#7dffa0');
      } else if (kind === 'magnet') {
        for (const o of this.orbs.getChildren()) o.magnet = true;
        this.floatText(x, y - 20, '자석!', '#8fa8ff');
      }
    }

    // ---------- 계약 ----------
    // 계약 중첩에서 능력치·최대 체력·보조무기를 처음부터 다시 계산합니다.
    // (진화하면 재료 계약의 효과가 빠져야 하므로 누적하지 않고 매번 새로 계산)
    recomputeStats() {
      const st = baseStats();
      let hpAdd = 0, hpMul = 1;
      const weapons = {};
      let mainLevel = 1, mainOverride = null;
      const apply = (effects, times) => {
        for (const [k, v] of Object.entries(effects)) {
          if (k === 'heal') continue; // 고른 순간 한 번만
          if (k === 'maxHpAdd') hpAdd += v * times;
          else if (k === 'maxHpMul') hpMul *= v ** times;
          else if (STAT_INFO[k].flat) st[k] += v * times;
          else st[k] *= v ** times;
        }
      };
      for (const [id, n] of Object.entries(this.pactStacks)) {
        if (!n) continue;
        const p = PACT[id];
        if (p.levels) {
          const lv = p.levels[n - 1];
          apply(lv.effects, 1);
          if (lv.weapon) weapons[lv.weapon.id] = lv.weapon;
          if (lv.spell) mainOverride = lv.spell;
        } else {
          apply(p.effects, n);
        }
        if (p.kind === 'weapon') weapons[p.weapon] = D.subWeapons[p.weapon].levels[n - 1];
        if (p.kind === 'main') mainLevel = 1 + n;
      }
      this.mainLevel = mainLevel;
      this.mainOverride = mainOverride;
      this.refreshSpell();
      this.stats = st;
      this.maxHp = Math.max(1, Math.round((D.player.maxHp + hpAdd) * hpMul));
      this.hp = Math.min(this.hp, this.maxHp); // 계약만으로 죽지는 않음

      // 보조무기: 이미 있던 무기는 다음 발동 시각을 유지하고 수치만 바꿉니다.
      const next = {};
      for (const [id, params] of Object.entries(weapons)) {
        const cur = this.subWeapons[id];
        next[id] = { params, nextAt: cur ? cur.nextAt : this.clock + 300, last: cur ? cur.last : null };
      }
      this.subWeapons = next;
    }

    // 이미 진화한 계약의 재료는 더 나오지 않습니다.
    blockedPacts() {
      const blocked = new Set();
      for (const p of D.pacts.list) {
        if (p.kind === 'evolved' && this.pactStacks[p.id]) p.evolvesFrom.forEach((id) => blocked.add(id));
      }
      return blocked;
    }

    availableEvolution() {
      const max = D.pacts.maxRiskyStacks;
      return D.pacts.list.find((p) => p.kind === 'evolved' && !this.pactStacks[p.id]
        && p.evolvesFrom.every((id) => (this.pactStacks[id] || 0) >= max)) || null;
    }

    weightedSample(list, count) {
      const pool = list.slice(), out = [];
      const W = D.pacts.weights;
      while (out.length < count && pool.length) {
        let roll = Math.random() * pool.reduce((s, p) => s + (W[p.kind] || 1), 0);
        let idx = pool.length - 1;
        for (let i = 0; i < pool.length; i++) {
          roll -= W[pool[i].kind] || 1;
          if (roll < 0) { idx = i; break; }
        }
        out.push(pool.splice(idx, 1)[0]);
      }
      return out;
    }

    // 카드: 작은 계약 1장 + 위험한·보조무기·진화 계약 2장. 진화할 수 있으면 진화 카드가 반드시 1장.
    rollPacts() {
      const Shuffle = Phaser.Utils.Array.Shuffle;
      const max = D.pacts.maxRiskyStacks;
      const blocked = this.blockedPacts();
      const small = Shuffle(D.pacts.list.filter((p) => p.kind === 'small'));
      const evo = this.availableEvolution();
      const pool = D.pacts.list.filter((p) => {
        if (p.kind === 'small' || blocked.has(p.id)) return false;
        if (p.kind === 'main' && p.spell !== this.spellId) return false; // 고른 마법의 강화만
        const n = this.pactStacks[p.id] || 0;
        if (p.kind === 'evolved') return n > 0 && n < max; // 진화 계약은 진화한 뒤에만 강화 카드로
        return n < max;
      });
      const picks = [small.shift()];
      if (evo) picks.push(evo);
      picks.push(...this.weightedSample(pool, 3 - picks.length));
      while (picks.length < 3 && small.length) picks.push(small.shift()); // 부족하면 작은 계약으로 채움
      return Shuffle(picks.filter(Boolean));
    }

    // 상자를 먼저, 그다음 레벨업을 하나씩 처리합니다.
    openNextChoice() {
      if (this.pendingChests > 0) {
        this.pendingChests -= 1;
        Sfx.play('chest');
        this.openPactChoice('보물 상자! 계약을 하나 고르세요');
      } else if (this.pendingLevelUps > 0) {
        this.pendingLevelUps -= 1;
        Sfx.play('level');
        const more = this.pendingLevelUps > 0 ? `  (${this.pendingLevelUps}번 더)` : '';
        this.openPactChoice(`레벨 업! 계약을 하나 고르세요${more}`);
      }
    }

    pactCard(pact) {
      const n = this.pactStacks[pact.id] || 0;
      const max = D.pacts.maxRiskyStacks;
      const GREEN = '#7dffa0', RED = '#ff7b7b';
      const effectLines = (effects) => {
        const { gains, costs } = describeEffects(effects);
        return {
          gains: gains.map((g) => ({ text: `▲ ${g}`, color: GREEN })),
          costs: costs.map((c) => ({ text: `▼ ${c}`, color: RED })),
        };
      };

      if (pact.kind === 'weapon') {
        const W = D.subWeapons[pact.weapon];
        const { gains, costs } = effectLines(pact.effects);
        return {
          title: pact.name,
          tag: `보조무기 계약  (${n}/${max})`, tagColor: '#8ff0d8', fill: 0x173a35, stroke: 0x5fe0c0,
          lines: [
            { text: n === 0 ? '▲ 보조무기 획득 (Lv 1)' : `▲ Lv ${n + 1}로 강화`, color: GREEN },
            { text: weaponLine(W.levels[n]), color: '#ffffff' },
            ...gains, ...costs,
          ],
        };
      }

      if (pact.kind === 'main') {
        const { gains, costs } = effectLines(pact.effects);
        return {
          title: pact.name,
          tag: `메인 무기 계약  (${n}/${max})`, tagColor: '#ffe9a3', fill: 0x2a2350, stroke: 0xffe066,
          lines: [
            { text: `▲ ${D.spells[pact.spell].name} Lv ${n + 2}로 강화`, color: GREEN },
            { text: spellLine(pact.spell, spellAt(pact.spell, n + 2)), color: '#ffffff' },
            ...gains, ...costs,
          ],
        };
      }

      if (pact.kind === 'evolved') {
        const lv = pact.levels[n];
        const { gains, costs } = effectLines(lv.effects);
        const lines = [];
        if (n === 0) {
          const [a, b] = pact.evolvesFrom.map((id) => PACT[id].name);
          lines.push({ text: `◆ ${a} + ${b} → 하나로`, color: '#ffd166' });
        }
        lines.push({ text: `★ ${pact.note}`, color: '#ffe9a3' });
        if (lv.weapon) lines.push({ text: `▲ ${D.subWeapons[lv.weapon.id].name}: ${weaponLine(lv.weapon)}`, color: GREEN });
        if (lv.spell) {
          const sid = pact.mainSpell;
          lines.push({ text: `▲ ${D.spells[sid].name}: ${spellLine(sid, { ...D.spells[sid], ...lv.spell })}`, color: GREEN });
        }
        lines.push(...gains, ...costs);
        return {
          title: pact.name,
          tag: n === 0 ? '진화 계약  (Lv 1, 체력 모두 회복)' : `진화 계약  (${n}/${max}, 합계 수치)`,
          tagColor: '#ffd166', fill: 0x3d3417, stroke: 0xffd166,
          lines,
        };
      }

      const risky = pact.kind === 'risky';
      const { gains, costs } = effectLines(pact.effects);
      return {
        title: pact.name,
        tag: risky ? `위험한 계약  (${n}/${max})` : '작은 계약',
        tagColor: risky ? '#ff9dbb' : '#a8e1ff',
        fill: risky ? 0x3a1d3f : 0x1d2f3f,
        stroke: risky ? 0xff6b9a : 0x7fd3ff,
        lines: [...gains, ...costs],
      };
    }

    openPactChoice(title) {
      const options = this.rollPacts();
      this.openPicker(title, options.map((p) => this.pactCard(p)), (i) => this.applyPact(options[i]));
    }

    applyPact(pact) {
      const evolving = pact.kind === 'evolved' && !this.pactStacks[pact.id];
      if (evolving) for (const id of pact.evolvesFrom) delete this.pactStacks[id]; // 재료 계약은 사라짐
      this.pactStacks[pact.id] = (this.pactStacks[pact.id] || 0) + 1;
      this.recomputeStats();
      const heal = pact.effects && pact.effects.heal;
      if (heal) this.hp = Math.min(this.maxHp, this.hp + heal);
      if (evolving) {
        this.hp = this.maxHp;
        this.announce(`진화!\n${pact.name}`, '#ffd166');
        Sfx.play('evolve');
      }
    }

    pactSummary() {
      const list = D.pacts.list.filter((p) => this.pactStacks[p.id]);
      if (!list.length) return '계약 없음';
      return list.map((p) => `${p.kind === 'evolved' ? '★' : ''}${p.name} ×${this.pactStacks[p.id]}`).join(' · ');
    }

    // ---------- 카드 선택 화면 (마법·계약 공용) ----------
    openPicker(title, cards, onPick) {
      this.state = 'choosing';
      this.physics.pause();
      this.tweens.pauseAll();
      this.player.setVelocity(0, 0);
      this.resetInput();
      this.picker = { title, cards, onPick };
      this.pickAllowedAt = this.time.now + D.ui.pickDelaySec * 1000; // 잘못 누르지 않게
      this.updateHud();
      this.buildPickerUi();
    }

    pick(index) {
      if (this.state !== 'choosing' || !this.picker || this.time.now < this.pickAllowedAt) return;
      if (!this.picker.cards[index]) return;
      const { onPick } = this.picker;
      Sfx.play('pick');
      this.picker = null;
      this.destroyPickerUi();
      onPick(index);
      if (this.pendingChests > 0 || this.pendingLevelUps > 0) { this.openNextChoice(); return; }
      this.state = 'playing';
      this.physics.resume();
      this.tweens.resumeAll();
      this.resetInput();
      this.updateHud();
    }

    buildPickerUi() {
      const { width: W, height: H } = this.scale;
      const add = (obj, depth = 41) => { obj.setScrollFactor(0).setDepth(depth); this.pickerUi.push(obj); return obj; };
      const font = 'sans-serif';
      const { title, cards } = this.picker;

      add(this.add.rectangle(0, 0, W, H, 0x000000, 0.7).setOrigin(0).setInteractive(), 39);
      const titleText = add(this.add.text(W / 2, 0, title, {
        fontFamily: font, fontSize: '22px', color: '#ffffff', fontStyle: 'bold',
        // 창이 숨겨진 채 열리면 화면 크기가 0일 수 있어, 줄바꿈 폭에 최소값을 둡니다.
        // (폭이 0 이하면 Phaser 가 예외를 내고 게임이 멈춤)
        align: 'center', wordWrap: { width: Math.max(200, W - 32) },
      }).setOrigin(0.5, 0));

      const n = cards.length, gap = 16;
      const horizontal = W >= n * 200 + (n + 1) * gap;
      const cw = horizontal ? Math.min(240, (W - gap * (n + 1)) / n) : Math.min(360, Math.max(200, W - 32));
      const wrap = { width: cw - 28, useAdvancedWrap: true };

      // 1) 글자를 먼저 만들어 카드마다 필요한 높이를 잽니다.
      const built = cards.map((card, i) => {
        const head = add(this.add.text(0, 0, `${i + 1}. ${card.title}`, {
          fontFamily: font, fontSize: '19px', color: '#ffffff', fontStyle: 'bold', wordWrap: wrap,
        }));
        const tag = add(this.add.text(0, 0, card.tag, { fontFamily: font, fontSize: '13px', color: card.tagColor, wordWrap: wrap }));
        const lines = card.lines.map((l) => add(this.add.text(0, 0, l.text, {
          fontFamily: font, fontSize: '15px', color: l.color, wordWrap: wrap,
        })));
        const height = 12 + head.height + 4 + tag.height + 10 + lines.reduce((s, t) => s + t.height + 5, 0) + 8;
        return { card, head, tag, lines, height };
      });

      // 2) 가장 큰 카드에 맞춰 크기를 정하고 배치합니다.
      const ch = Math.max(horizontal ? 220 : 0, ...built.map((b) => b.height));
      const totalW = horizontal ? n * cw + (n - 1) * gap : cw;
      const totalH = horizontal ? ch : n * ch + (n - 1) * gap;
      const x0 = (W - totalW) / 2;
      const y0 = Math.max(titleText.height + 36, (H - totalH) / 2 + 20);
      titleText.setY(y0 - titleText.height - 14);

      built.forEach((b, i) => {
        const x = horizontal ? x0 + i * (cw + gap) : x0;
        const y = horizontal ? y0 : y0 + i * (ch + gap);

        const bg = add(this.add.graphics(), 40);
        bg.fillStyle(b.card.fill, 1).fillRoundedRect(x, y, cw, ch, 12);
        bg.lineStyle(2, b.card.stroke, 1).strokeRoundedRect(x, y, cw, ch, 12);

        let ly = y + 12;
        b.head.setPosition(x + 14, ly); ly += b.head.height + 4;
        b.tag.setPosition(x + 14, ly); ly += b.tag.height + 10;
        for (const t of b.lines) { t.setPosition(x + 14, ly); ly += t.height + 5; }

        add(this.add.zone(x, y, cw, ch).setOrigin(0).setInteractive({ useHandCursor: true }), 42)
          .on('pointerup', () => this.pick(i));
      });
    }

    destroyPickerUi() {
      for (const obj of this.pickerUi) obj.destroy();
      this.pickerUi = [];
    }

    // ---------- 피격과 종료 ----------
    onPlayerTouched(player, enemy) {
      this.hurtPlayer(enemy.contactDamage);
    }

    onShotHit(player, shot) {
      if (!shot.active) return;
      if (this.hurtPlayer(shot.damage)) shot.destroy(); // 무적 중에는 탄이 통과
    }

    hurtPlayer(rawDamage) {
      if (this.state !== 'playing' || this.clock < this.invincibleUntil) return false;
      const player = this.player;
      const damage = Math.round(rawDamage * this.stats.damageTakenMul);
      this.hp = Math.max(0, this.hp - damage);
      const invMs = D.player.invincibleSec * 1000;
      this.invincibleUntil = this.clock + invMs;

      // 타격감: 화면 흔들림, 빨간 번쩍임, 소리
      this.cameras.main.shake(D.feel.hurtShake.ms, D.feel.hurtShake.intensity);
      this.tweens.killTweensOf(this.hurtFlash);
      this.hurtFlash.setAlpha(D.feel.hurtFlashAlpha);
      this.tweens.add({ targets: this.hurtFlash, alpha: 0, duration: 250 });
      Sfx.play('hurt');

      this.tweens.killTweensOf(player);
      player.setAlpha(1);
      this.tweens.add({
        targets: player, alpha: 0.25, duration: 100, yoyo: true,
        repeat: Math.max(0, Math.round(invMs / 200) - 1),
        onComplete: () => player.setAlpha(1),
      });

      if (this.hp <= 0) this.endRun();
      return true;
    }

    // 게임은 체력이 0이 될 때만 끝납니다. 보스를 쓰러뜨렸으면 클리어로 표시합니다.
    endRun() {
      this.state = 'over';
      this.physics.pause();
      this.tweens.killTweensOf(this.player);
      this.player.setAlpha(1).setTint(0x555555);
      this.resetInput();
      this.telegraph.clear();
      this.restartAllowedAt = this.time.now + 500; // 누르던 손가락으로 바로 재시작되지 않게
      this.updateHud();

      const cleared = this.bossKilled;
      const spell = this.spellId ? D.spells[this.spellId].name : '-';
      // 최고 기록: 브라우저에만 저장(D-005)
      const best = store.get('witch.best', 0);
      const isNewBest = this.score > best;
      if (isNewBest) store.set('witch.best', this.score);
      Sfx.play('over');
      Music.stop(); // 음악은 서서히 줄어들며 멈춤
      const lines = [
        cleared ? '클리어!' : '게임오버',
        '',
        `점수 ${this.score}`,
        isNewBest ? (best > 0 ? `★ 최고 기록! (이전 ${best})` : '★ 첫 기록!') : `최고 점수 ${best}`,
        `처치 ${this.kills}  ·  레벨 ${this.level}`,
        `${spell}  ·  생존 ${fmtTime(this.clock)}`,
      ];
      if (cleared) lines.push(`무한 모드 ${fmtTime(this.clock - this.endlessStart)} 버팀`);

      // 게임 종료 창: 결과 + 고른 계약 + 무기별 누적 피해표
      this.overLines = lines.slice(2);
      this.overTitle = lines[0];
      this.overColor = cleared ? '#ffe066' : '#ffffff';
      this.panelKind = 'over';
      this.buildPanel();
    }

    // ---------- 일시정지 ----------
    onFocusLost() {
      this.resetInput();
      Music.setFocusLost(true); // 창이 가려지면 어떤 화면에서든 음악도 멈춤
      if (this.state === 'playing') this.openPause();
    }

    // 창이 다시 보이면 음악을 이어서 재생(일시정지 창이 열려 있으면 계속 멈춤)
    onFocusBack() {
      Music.setFocusLost(false);
    }

    openPause() {
      if (this.state !== 'playing') return;
      this.state = 'paused';
      Music.setGamePaused(true);
      this.physics.pause();
      this.tweens.pauseAll();
      this.player.setVelocity(0, 0);
      this.resetInput();
      this.panelKind = 'pause';
      this.buildPanel();
      Sfx.play('pick');
    }

    closePause() {
      if (this.state !== 'paused') return;
      this.destroyPanel();
      this.panelKind = null;
      this.state = 'playing';
      Music.setGamePaused(false); // 멈춘 자리부터 이어서 재생
      this.physics.resume();
      this.tweens.resumeAll();
      this.resetInput();
      Sfx.play('pick');
    }

    // ---------- 현재 능력과 무기별 피해표 ----------
    // 무기의 이름과 레벨. 진화했으면 ★진화 이름과 진화 레벨
    weaponLabel(id) {
      const evo = D.pacts.list.find((p) => p.kind === 'evolved' && this.pactStacks[p.id]
        && (p.mainSpell === id || p.levels.some((lv) => lv.weapon && lv.weapon.id === id)));
      if (evo) return `${D.spells[id] ? D.spells[id].name : D.subWeapons[id].name} ★${evo.name} Lv ${this.pactStacks[evo.id]}`;
      if (D.spells[id]) return `${D.spells[id].name} Lv ${this.mainLevel}`;
      return `${D.subWeapons[id].name} Lv ${this.pactStacks[`w-${id}`] || 1}`;
    }

    // 피해표의 행: 지금 가진 무기 + 피해를 준 무기, 피해가 큰 순서
    damageRows() {
      const ids = new Set(Object.keys(this.damageBySource).filter((id) => id !== 'etc'));
      if (this.spellId) ids.add(this.spellId);
      Object.keys(this.subWeapons).forEach((id) => ids.add(id));
      const total = Object.values(this.damageBySource).reduce((s, r) => s + r.dmg, 0);
      const rows = [...ids].map((id) => {
        const r = this.damageBySource[id] || { dmg: 0, kills: 0 };
        return { label: this.weaponLabel(id), dmg: r.dmg, kills: r.kills };
      }).sort((a, b) => b.dmg - a.dmg);
      return { rows, total, totalKills: Object.values(this.damageBySource).reduce((s, r) => s + r.kills, 0) };
    }

    // 계약 때문에 바뀐 능력치만 한 줄로
    statsSummary() {
      const pct = (v) => `${v > 1 ? '+' : '−'}${Math.abs(Math.round((v - 1) * 100))}%`;
      const parts = [];
      for (const [k, info] of Object.entries(STAT_INFO)) {
        if (!(k in this.stats)) continue;
        const v = this.stats[k];
        if (info.flat) { if (v) parts.push(`${info.label} ${info.pct ? `+${Math.round(v * 100)}%` : `+${v}`}`); continue; }
        if (Math.abs(v - 1) >= 0.005) parts.push(`${info.label} ${pct(v)}`);
      }
      return parts.length ? parts.join(' · ') : '바뀐 능력치 없음';
    }

    // ---------- 공용 창(일시정지·게임 종료) ----------
    buildPanel() {
      if (this.panelKind === 'settings') { this.buildSettingsPanel(); return; }
      if (this.panelKind === 'title') { this.buildTitlePanel(); return; }
      this.destroyPanel();
      const { width: W, height: H } = this.scale;
      const add = (obj, depth = 52) => { obj.setScrollFactor(0).setDepth(depth); this.panelUi.push(obj); return obj; };
      const font = 'sans-serif';
      const pw = Math.max(260, Math.min(560, W - 24));
      const left = (W - pw) / 2 + 18, right = (W + pw) / 2 - 18, inner = right - left;
      const small = W < 420;
      const fs = (n) => `${small ? n - 1 : n}px`;
      const objs = []; // 패널 안의 글자·버튼(나중에 세로 위치를 한꺼번에 옮김)
      let y = 16;
      const text = (str, opts = {}) => {
        const t = add(this.add.text(opts.x ?? left, y, str, {
          fontFamily: font, fontSize: fs(opts.size || 15), color: opts.color || '#ffffff',
          fontStyle: opts.bold ? 'bold' : 'normal', align: opts.align || 'left',
          wordWrap: opts.noWrap ? undefined : { width: Math.max(120, opts.width || inner), useAdvancedWrap: true },
        }));
        if (opts.origin) t.setOrigin(...opts.origin);
        objs.push(t);
        return t;
      };
      const gap = (n) => { y += n; };
      const isPause = this.panelKind === 'pause';

      // 제목
      const title = text(isPause ? '일시정지' : this.overTitle, {
        size: 24, bold: true, color: isPause ? '#ffffff' : this.overColor, x: W / 2, origin: [0.5, 0], noWrap: true,
      });
      gap(title.height + 10);

      if (!isPause) {
        const t = text(this.overLines.join('\n'), { size: 16, x: W / 2, origin: [0.5, 0], align: 'center' });
        gap(t.height + 12);
      }

      // 현재 능력
      text(isPause ? '현재 능력' : '이번 판의 능력', { size: 15, bold: true, color: '#ffe9a3' });
      gap(22);
      const weapons = [this.spellId ? `메인 ${this.weaponLabel(this.spellId)}` : '메인 없음'];
      const subs = Object.keys(this.subWeapons).map((id) => this.weaponLabel(id));
      weapons.push(subs.length ? `보조 ${subs.join(', ')}` : '보조무기 없음');
      let t = text(weapons.join('\n'), { size: 14 });
      gap(t.height + 4);
      t = text(`계약: ${this.pactSummary()}`, { size: 14, color: '#d8d0f5' });
      gap(t.height + 4);
      t = text(this.statsSummary(), { size: 13, color: '#a8e1ff' });
      gap(t.height + 12);

      // 무기별 피해표
      text(isPause ? '무기별 피해' : '무기별 누적 피해', { size: 15, bold: true, color: '#ffe9a3' });
      gap(22);
      const colDmg = left + inner * 0.68, colPct = left + inner * 0.84, colKill = right;
      const header = (label, x, origin) => text(label, { size: 12, color: '#9a92c0', x, origin, noWrap: true });
      header('무기', left, [0, 0]); header('피해', colDmg, [1, 0]); header('비율', colPct, [1, 0]); header('처치', colKill, [1, 0]);
      gap(18);
      const { rows, total, totalKills } = this.damageRows();
      const nameWidth = inner * 0.68 - 70;
      for (const r of rows) {
        const name = text(r.label, { size: 13, width: nameWidth });
        text(`${Math.round(r.dmg)}`, { size: 13, x: colDmg, origin: [1, 0], noWrap: true });
        text(total > 0 ? `${Math.round((r.dmg / total) * 100)}%` : '-', { size: 13, x: colPct, origin: [1, 0], noWrap: true, color: '#c9c2e8' });
        text(`${r.kills}`, { size: 13, x: colKill, origin: [1, 0], noWrap: true });
        gap(name.height + 4);
      }
      if (!rows.length) { text('아직 기록 없음', { size: 13, color: '#9a92c0' }); gap(18); }
      const totalLine = text('합계', { size: 13, bold: true });
      text(`${Math.round(total)}`, { size: 13, bold: true, x: colDmg, origin: [1, 0], noWrap: true });
      text(`${totalKills}`, { size: 13, bold: true, x: colKill, origin: [1, 0], noWrap: true });
      gap(totalLine.height + 14);

      // 버튼(일시정지) / 안내(게임 종료)
      const buttons = isPause
        ? [['이어하기 (Esc)', () => this.closePause()], ['설정', () => this.openSettings()],
          ['다시 시작', () => this.scene.restart()]]
        : [['다시 시작', () => this.tryRestart()]];
      // 버튼이 너무 좁아지면(110 px 미만) 여러 줄로 놓음
      const bh = 38, bgap = 10;
      const cols = Math.max(1, Math.min(buttons.length, Math.floor((inner + bgap) / (110 + bgap))));
      const bw = (inner - bgap * (cols - 1)) / cols;
      const btnObjs = [];
      buttons.forEach(([label, fn], i) => {
        const bx = left + (i % cols) * (bw + bgap), by = y + Math.floor(i / cols) * (bh + bgap);
        const g = add(this.add.graphics(), 52);
        const lbl = text(label, { size: 15, bold: true, x: bx + bw / 2, origin: [0.5, 0.5], noWrap: true });
        lbl.y = by + bh / 2;
        const zone = add(this.add.zone(bx, by, bw, bh).setOrigin(0).setInteractive({ useHandCursor: true }), 53);
        zone.isPanelButton = true;
        zone.on('pointerup', fn);
        btnObjs.push({ g, bx, by, zone });
        objs.push(zone);
      });
      gap(Math.ceil(buttons.length / cols) * (bh + bgap) - bgap + 8);
      if (!isPause) { const h = text('클릭·터치 또는 스페이스로 다시 시작', { size: 12, color: '#9a92c0', x: W / 2, origin: [0.5, 0], noWrap: true }); gap(h.height + 4); }
      gap(10);

      // 창 크기에 맞춰 세로 가운데로 옮기고, 너무 길면 위에서부터 보이게 함
      const panelH = y;
      const top = Math.max(8, (H - panelH) / 2);
      objs.forEach((o) => { o.y += top; });
      btnObjs.forEach((b) => {
        b.g.fillStyle(0x3a2f6b, 1).fillRoundedRect(b.bx, b.by + top, bw, bh, 8);
        b.g.lineStyle(2, 0xb9adf5, 1).strokeRoundedRect(b.bx, b.by + top, bw, bh, 8);
      });
      const dim = add(this.add.rectangle(0, 0, W, H, 0x000000, 0.6).setOrigin(0).setInteractive(), 50);
      const bg = add(this.add.graphics(), 51);
      bg.fillStyle(0x16112b, 0.96).fillRoundedRect((W - pw) / 2, top, pw, panelH, 14);
      bg.lineStyle(2, 0x6b5bb0, 1).strokeRoundedRect((W - pw) / 2, top, pw, panelH, 14);
      dim.isPanelButton = isPause; // 일시정지 중 바깥을 눌러도 이동으로 처리하지 않음(게임 종료는 눌러서 재시작)
    }

    // ---------- 설정 창 (일시정지 창의 "설정" 버튼) ----------
    // 설정 창이 열려 있는 동안은 크기를 들으며 맞출 수 있게 배경음악을 다시 틉니다.
    // 시작 화면과 일시정지 창에서 열 수 있고, 닫으면 연 곳으로 돌아갑니다.
    openSettings() {
      if (this.state !== 'paused' && this.state !== 'title') return;
      this.settingsFrom = this.panelKind;
      this.panelKind = 'settings';
      Music.setGamePaused(false);
      this.buildPanel();
    }

    closeSettings() {
      if (this.panelKind !== 'settings') return;
      this.panelKind = this.settingsFrom || 'pause';
      if (this.panelKind === 'pause') Music.setGamePaused(true); // 일시정지 창으로 돌아가면 음악도 다시 멈춤
      this.buildPanel();
      Sfx.play('pick');
    }

    // ---------- 시작 화면 ----------
    buildTitlePanel() {
      this.destroyPanel();
      const { width: W, height: H } = this.scale;
      const add = (obj, depth = 52) => { obj.setScrollFactor(0).setDepth(depth); this.panelUi.push(obj); return obj; };
      const font = 'sans-serif';
      const pw = Math.max(260, Math.min(520, W - 24));
      const left = (W - pw) / 2 + 20, right = (W + pw) / 2 - 20, inner = right - left;
      const small = W < 420;
      const objs = [], buttons = [];
      let y = 18;
      const text = (str, opts = {}) => {
        const t = add(this.add.text(opts.x ?? left, y, str, {
          fontFamily: font, fontSize: `${opts.size || 15}px`, color: opts.color || '#ffffff',
          fontStyle: opts.bold ? 'bold' : 'normal', align: opts.align || 'left',
          stroke: opts.stroke || undefined, strokeThickness: opts.stroke ? 5 : 0,
          wordWrap: opts.noWrap ? undefined : { width: Math.max(120, opts.width || inner), useAdvancedWrap: true },
        }));
        if (opts.origin) t.setOrigin(...opts.origin);
        objs.push(t);
        return t;
      };
      const button = (label, x, by, w, h, fn, primary) => {
        const g = add(this.add.graphics(), 52);
        const lbl = text(label, { size: 16, bold: true, x: x + w / 2, origin: [0.5, 0.5], noWrap: true });
        lbl.y = by + h / 2;
        const zone = add(this.add.zone(x, by, w, h).setOrigin(0).setInteractive({ useHandCursor: true }), 53);
        zone.isPanelButton = true;
        zone.on('pointerup', fn);
        objs.push(zone);
        buttons.push({ g, x, by, w, h, primary });
      };

      // 마법사 그림과 제목
      const hero = add(this.add.image(W / 2, y, 'player').setOrigin(0.5, 0).setScale(small ? 2.4 : 3), 52);
      objs.push(hero);
      y += hero.displayHeight + 8;
      const title = text(D.title.name, { size: small ? 30 : 36, bold: true, color: '#ffe066', stroke: '#2a1f55', x: W / 2, origin: [0.5, 0], noWrap: true });
      y += title.height + 2;
      const tag = text(D.title.tagline, { size: 15, color: '#c9c2e8', x: W / 2, origin: [0.5, 0], noWrap: true });
      y += tag.height + 16;

      // 조작과 규칙
      text('조작과 규칙', { size: 15, bold: true, color: '#ffe9a3' });
      y += 24;
      const labelW = small ? 58 : 70;
      const rows = [
        ['이동', 'PC: WASD·방향키  /  휴대폰: 화면을 누른 채 끌기'],
        ['공격', '자동으로 나갑니다. 시작할 때 마법 하나를 고릅니다.'],
        ['계약', '레벨업·상자 때 카드 3장 중 하나를 고릅니다(숫자 1~3). 강한 계약일수록 대가가 큽니다.'],
        ['목표', '3분을 버티면 보스 등장 → 쓰러뜨리면 클리어 → 무한 모드에서 최고 점수 도전'],
        ['일시정지', 'Esc 또는 오른쪽 위 버튼. 설정·음소거도 여기서 합니다.'],
      ];
      for (const [label, desc] of rows) {
        text(label, { size: 14, bold: true, color: '#b9adf5', noWrap: true });
        const d = text(desc, { size: 14, x: left + labelW, width: inner - labelW });
        y += d.height + 7;
      }

      const best = store.get('witch.best', 0);
      if (best > 0) {
        y += 4;
        const b = text(`최고 점수 ${best}`, { size: 15, bold: true, color: '#ffe066', x: W / 2, origin: [0.5, 0], noWrap: true });
        y += b.height;
      }
      y += 14;

      // 버튼: 시작하기(넓게) / 설정
      const bh = 42, gapX = 10, startW = Math.round(inner * 0.64);
      button('시작하기 (Space)', left, y, startW, bh, () => this.startFromTitle(), true);
      button('설정', left + startW + gapX, y, inner - startW - gapX, bh, () => this.openSettings(), false);
      y += bh + 10;
      const hint = text('화면을 처음 누르면 소리가 켜집니다.', { size: 12, color: '#9a92c0', x: W / 2, origin: [0.5, 0], noWrap: true });
      y += hint.height + 16;

      // 세로 가운데로 옮기고 그림을 그림
      const panelH = y;
      const top = Math.max(8, (H - panelH) / 2);
      objs.forEach((o) => { o.y += top; });
      buttons.forEach((b) => {
        b.g.fillStyle(b.primary ? 0x5b3fb0 : 0x3a2f6b, 1).fillRoundedRect(b.x, b.by + top, b.w, b.h, 9);
        b.g.lineStyle(2, b.primary ? 0xffe066 : 0xb9adf5, 1).strokeRoundedRect(b.x, b.by + top, b.w, b.h, 9);
      });
      const dim = add(this.add.rectangle(0, 0, W, H, 0x0c0918, 0.85).setOrigin(0).setInteractive(), 50);
      dim.isPanelButton = true;
      const bg = add(this.add.graphics(), 51);
      bg.fillStyle(0x16112b, 0.96).fillRoundedRect((W - pw) / 2, top, pw, panelH, 16);
      bg.lineStyle(2, 0x6b5bb0, 1).strokeRoundedRect((W - pw) / 2, top, pw, panelH, 16);
    }

    buildSettingsPanel() {
      this.destroyPanel();
      const { width: W, height: H } = this.scale;
      const add = (obj, depth = 52) => { obj.setScrollFactor(0).setDepth(depth); this.panelUi.push(obj); return obj; };
      const font = 'sans-serif';
      const pw = Math.max(260, Math.min(460, W - 24));
      const left = (W - pw) / 2 + 18, right = (W + pw) / 2 - 18, inner = right - left;
      const objs = [], buttons = [], sliders = [];
      let y = 16;
      const text = (str, opts = {}) => {
        const t = add(this.add.text(opts.x ?? left, y, str, {
          fontFamily: font, fontSize: `${opts.size || 15}px`, color: opts.color || '#ffffff', fontStyle: opts.bold ? 'bold' : 'normal',
        }));
        if (opts.origin) t.setOrigin(...opts.origin);
        objs.push(t);
        return t;
      };
      // 누를 수 있는 사각 버튼(그림은 위치가 정해진 뒤에 그림)
      const button = (label, x, by, w, h, fn, opts = {}) => {
        const g = add(this.add.graphics(), 52);
        const lbl = text(label, { size: opts.size || 15, bold: true, x: x + w / 2, origin: [0.5, 0.5] });
        lbl.y = by + h / 2;
        const zone = add(this.add.zone(x, by, w, h).setOrigin(0).setInteractive({ useHandCursor: true }), 53);
        zone.isPanelButton = true;
        zone.on('pointerup', fn);
        objs.push(zone);
        buttons.push({ g, x, by, w, h, active: !!opts.active });
        return lbl;
      };

      const title = text('설정', { size: 24, bold: true, x: W / 2, origin: [0.5, 0] });
      y += title.height + 14;

      // 크기 막대: [−] ━━━●━━━ [+], 0~200% (10% 단위). 막대를 누르거나 끌어서도 바꿈
      const STEP = 10, MAX = 200;
      const addSlider = (label, get, set) => {
        text(label, { size: 15, bold: true, color: '#ffe9a3' });
        const valueText = text('', { size: 15, bold: true, x: right, origin: [1, 0] });
        y += 26;
        const h = 32, bw = 40;
        const barX = left + bw + 12, barW = inner - (bw + 12) * 2;
        const slider = { get, set, valueText, barX, barW, by: y, h, g: add(this.add.graphics(), 52) };
        const change = (v) => {
          const nv = Math.min(MAX, Math.max(0, Math.round(v / STEP) * STEP));
          if (nv !== slider.get()) { slider.set(nv); this.drawSlider(slider); }
        };
        button('−', left, y, bw, h, () => change(slider.get() - STEP), { size: 18 });
        button('+', right - bw, y, bw, h, () => change(slider.get() + STEP), { size: 18 });
        const zone = add(this.add.zone(barX - 8, y, barW + 16, h).setOrigin(0).setInteractive({ useHandCursor: true }), 53);
        zone.isPanelButton = true;
        const fromPointer = (pt) => change(((pt.x - barX) / barW) * MAX);
        zone.on('pointerdown', fromPointer);
        zone.on('pointermove', (pt) => { if (pt.isDown) fromPointer(pt); });
        objs.push(zone);
        sliders.push(slider);
        y += h + 18;
      };
      addSlider('배경음악', () => Music.level, (v) => Music.setLevel(v));
      addSlider('효과음', () => Sfx.level, (v) => { Sfx.setLevel(v); Sfx.play('pick'); }); // 바꾼 크기로 확인용 소리(끌 때 너무 자주 나지 않게 간격 제한은 그대로)

      // 음소거: 배경음악과 효과음을 모두 끔(크기 설정은 그대로 둠). 켜져 있으면 강조 색
      button(Sfx.muted ? '음소거 해제' : '음소거', left, y, inner, 38,
        () => { this.toggleSound(); this.buildPanel(); }, { active: Sfx.muted });
      y += 38 + 10;
      const half = (inner - 10) / 2;
      button('기본값으로', left, y, half, 38, () => { Music.setLevel(100); Sfx.setLevel(100); this.buildPanel(); Sfx.play('pick'); });
      button('뒤로 (Esc)', left + half + 10, y, half, 38, () => this.closeSettings());
      y += 38 + 10;
      const hint = text('100%가 기본 크기입니다. 설정은 이 브라우저에 저장됩니다.', { size: 12, color: '#9a92c0', x: W / 2, origin: [0.5, 0] });
      y += hint.height + 14;

      // 세로 가운데로 옮기고 그림을 그림
      const panelH = y;
      const top = Math.max(8, (H - panelH) / 2);
      objs.forEach((o) => { o.y += top; });
      buttons.forEach((b) => {
        b.g.fillStyle(b.active ? 0x7a2f4f : 0x3a2f6b, 1).fillRoundedRect(b.x, b.by + top, b.w, b.h, 8);
        b.g.lineStyle(2, b.active ? 0xff8cc0 : 0xb9adf5, 1).strokeRoundedRect(b.x, b.by + top, b.w, b.h, 8);
      });
      sliders.forEach((sl) => { sl.by += top; this.drawSlider(sl); });
      const dim = add(this.add.rectangle(0, 0, W, H, 0x000000, 0.6).setOrigin(0).setInteractive(), 50);
      dim.isPanelButton = true;
      const bg = add(this.add.graphics(), 51);
      bg.fillStyle(0x16112b, 0.96).fillRoundedRect((W - pw) / 2, top, pw, panelH, 14);
      bg.lineStyle(2, 0x6b5bb0, 1).strokeRoundedRect((W - pw) / 2, top, pw, panelH, 14);
    }

    // 크기 막대 그리기: 채워진 부분, 100%(기본) 눈금, 손잡이
    drawSlider(sl) {
      const v = sl.get(), cy = sl.by + sl.h / 2, MAX = 200;
      const fillW = sl.barW * (v / MAX);
      sl.g.clear();
      sl.g.fillStyle(0x000000, 0.5).fillRoundedRect(sl.barX, cy - 5, sl.barW, 10, 5);
      if (fillW > 0) sl.g.fillStyle(0x9b7bff, 1).fillRoundedRect(sl.barX, cy - 5, Math.max(10, fillW), 10, 5);
      sl.g.fillStyle(0xffffff, 0.5).fillRect(sl.barX + sl.barW / 2 - 1, cy - 9, 2, 18);
      sl.g.fillStyle(0xffffff, 1).fillCircle(sl.barX + fillW, cy, 9);
      sl.valueText.setText(`${v}%`);
    }

    destroyPanel() {
      for (const o of this.panelUi) o.destroy();
      this.panelUi = [];
    }

    tryRestart() {
      if (this.time.now >= this.restartAllowedAt) this.scene.restart();
    }

    // ---------- 화면 정보 ----------
    createHud() {
      this.hpBar = this.add.graphics().setScrollFactor(0).setDepth(25);
      this.hudText = this.add.text(16, 50, '', {
        fontFamily: 'sans-serif', fontSize: '16px', color: '#ffffff', lineSpacing: 2,
        // 무기 줄이 길어도 화면 밖으로 넘치지 않게 줄바꿈(폭은 onResize 에서 맞춤)
        wordWrap: { width: Math.max(200, this.scale.width - 32), useAdvancedWrap: true },
      }).setScrollFactor(0).setDepth(25);
      this.timerText = this.add.text(0, 12, '', {
        fontFamily: 'sans-serif', fontSize: '22px', color: '#ffffff', fontStyle: 'bold', align: 'right',
      }).setOrigin(1, 0).setScrollFactor(0).setDepth(25);
      this.barLabel = this.add.text(0, 0, '', {
        fontFamily: 'sans-serif', fontSize: '14px', color: '#ffffff', fontStyle: 'bold',
      }).setOrigin(0.5, 1).setScrollFactor(0).setDepth(25);
      // 맞았을 때 화면 전체가 잠깐 빨갛게
      this.hurtFlash = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0xff0000, 1)
        .setOrigin(0).setScrollFactor(0).setDepth(26).setAlpha(0);
      // 일시정지 버튼(휴대폰용, 키보드 Esc 와 같음). 음소거는 일시정지 → 설정 창에만 있음
      this.pauseBtn = this.add.text(0, 44, '일시정지 (Esc)', {
        fontFamily: 'sans-serif', fontSize: '13px', color: '#ffffff', backgroundColor: '#00000066', padding: { x: 6, y: 3 },
      }).setOrigin(1, 0).setScrollFactor(0).setDepth(27).setInteractive({ useHandCursor: true });
      this.pauseBtn.on('pointerdown', () => { if (this.state === 'playing') this.openPause(); });
      this.onResize();
      this.updateHud();
    }

    // 음소거 켜고 끄기(설정 창의 음소거 버튼)
    toggleSound() {
      Sfx.unlock();
      Sfx.setMuted(!Sfx.muted);
      Sfx.play('pick');
    }

    // 적이 맞은 피해 숫자. 너무 많아지면(maxDamageNumbers) 새 숫자는 띄우지 않음
    showDamage(x, y, amount) {
      if (!D.feel.damageNumbers || this.damageTextCount >= D.feel.maxDamageNumbers) return;
      this.damageTextCount += 1;
      const t = this.add.text(x + Phaser.Math.Between(-8, 8), y, `${Math.max(1, Math.round(amount))}`, {
        fontFamily: 'sans-serif', fontSize: '13px', color: '#ffffff', fontStyle: 'bold', stroke: '#000000', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(27);
      this.tweens.add({
        targets: t, y: y - 22, alpha: 0, duration: 450,
        onComplete: () => { t.destroy(); this.damageTextCount -= 1; },
      });
    }

    announce(message, color = '#ff7bb5') {
      const t = this.add.text(this.scale.width / 2, this.scale.height * 0.3, message, {
        fontFamily: 'sans-serif', fontSize: '28px', color, fontStyle: 'bold', align: 'center',
        stroke: '#000000', strokeThickness: 5,
      }).setOrigin(0.5).setScrollFactor(0).setDepth(28);
      this.tweens.add({ targets: t, alpha: 0, delay: 1500, duration: 500, onComplete: () => t.destroy() });
    }

    floatText(x, y, message, color) {
      const t = this.add.text(x, y, message, {
        fontFamily: 'sans-serif', fontSize: '16px', color, fontStyle: 'bold', stroke: '#000000', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(27);
      this.tweens.add({ targets: t, y: y - 30, alpha: 0, duration: 900, onComplete: () => t.destroy() });
    }

    // 체력 막대를 보여줄 큰 적: 보스가 있으면 보스, 없으면 가장 최근의 중간 보스
    barTarget() {
      if (this.boss && this.boss.active) return this.boss;
      const big = this.enemies.getChildren().filter((e) => e.data_.showBar);
      return big.length ? big[big.length - 1] : null;
    }

    updateHud() {
      const { width: W, height: H } = this.scale;
      const w = 200;
      const hpRatio = this.hp / this.maxHp;
      const xpRatio = Phaser.Math.Clamp(this.xp / this.xpNeeded(), 0, 1);
      const g = this.hpBar;
      g.clear();
      g.fillStyle(0x000000, 0.5).fillRect(16, 16, w, 14);
      g.fillStyle(0xff5d73, 1).fillRect(16, 16, w * hpRatio, 14);
      g.lineStyle(1, 0xffffff, 0.6).strokeRect(16, 16, w, 14);
      g.fillStyle(0x000000, 0.5).fillRect(16, 34, w, 8);
      g.fillStyle(D.xp.color, 1).fillRect(16, 34, w * xpRatio, 8);

      // 보스·중간 보스 체력: 화면 아래
      const big = this.barTarget();
      if (big) {
        const bw = Math.min(360, W - 32), bx = (W - bw) / 2, by = H - 28;
        g.fillStyle(0x000000, 0.5).fillRect(bx, by, bw, 12);
        g.fillStyle(big.data_.color, 1).fillRect(bx, by, bw * Math.max(0, big.hp / big.maxHp), 12);
        g.lineStyle(1, 0xffffff, 0.6).strokeRect(bx, by, bw, 12);
        this.barLabel.setText(big.data_.name).setPosition(W / 2, by - 4).setVisible(true);
      } else {
        this.barLabel.setVisible(false);
      }

      let text = `HP ${this.hp}/${this.maxHp}   Lv ${this.level}\n처치 ${this.kills}   점수 ${this.score}`;
      if (this.spellId) {
        const main = `${D.spells[this.spellId].name} ${this.mainOverride ? '★' : `Lv ${this.mainLevel}`}`;
        const subs = Object.keys(this.subWeapons).map((id) => D.subWeapons[id].name);
        text += `\n${main}${subs.length ? `  ·  보조 ${subs.join(' · ')}` : ''}`;
      }
      if (DEBUG) {
        const st = Object.entries(this.stats).map(([k, v]) => `${k.replace('Mul', '')} ${(+v).toFixed(2)}`).join('  ');
        text += `\n${this.phase} step ${this.endlessStep()}  적 ${this.enemies.countActive()}  탄 ${this.enemyShots.countActive()}  ` +
          `장판 ${this.zones.length}  FPS ${Math.round(this.game.loop.actualFps)}` +
          `\nXP ${this.xp.toFixed(1)}/${this.xpNeeded()}  계약 ${JSON.stringify(this.pactStacks)}\n${st}`;
      }
      this.hudText.setText(text);

      let timer;
      if (this.phase === 'run') timer = `${fmtTime(this.clock)} / ${fmtTime(D.spawn.runSec * 1000)}`;
      else if (this.phase === 'boss') timer = `보스전 ${fmtTime(this.clock)}`;
      else timer = `무한 ${fmtTime(this.clock - this.endlessStart)}`;
      this.timerText.setText(timer);
    }

    onResize() {
      const { width, height } = this.scale;
      this.floor.setSize(width, height);
      if (this.timerText) this.timerText.setX(width - 16);
      if (this.hudText) this.hudText.setWordWrapWidth(Math.max(200, width - 32), true);
      if (this.pauseBtn) this.pauseBtn.setX(width - 16);
      if (this.hurtFlash) this.hurtFlash.setSize(width, height);
      if (this.panelKind && this.panelUi.length) this.buildPanel();
      if (this.state === 'choosing' && this.picker) { this.destroyPickerUi(); this.buildPickerUi(); }
    }
  }

  window.game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#1b1530',
    scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
    physics: { default: 'arcade', arcade: { debug: DEBUG } },
    scene: [GameScene],
  });
})();
