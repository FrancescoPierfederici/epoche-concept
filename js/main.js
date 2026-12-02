/* EPOCHE — motore dello scroll
 * Un'unica "pista" lunga: lo scroll diventa una posizione nel tempo (0 = Roma, 4 = oggi).
 * Il canvas disegna la piazza. Oggi i passaggi tra epoche sono dissolvenze segnaposto;
 * quando arrivano le clip Kling, basta riempire TRANSITIONS[i].frames e verranno usate quelle.
 */
(() => {
  'use strict';

  // ---------- dati ----------
  const EPOCHS = [
    { year: 125,  era: 'd.C.', img: 'assets/img/epoche-1-roma.jpg',         num: 'I',   name: 'Il tempio',     text: 'Qui sorgeva un piccolo tempio. L’acqua della fontana scendeva già dalla collina.' },
    { year: 1250, era: '',     img: 'assets/img/epoche-2-medioevo.jpg',     num: 'II',  name: 'La torre',      text: 'Il tempio crolla, le pietre restano. Il borgo si chiude attorno alla sua piazza.' },
    { year: 1500, era: '',     img: 'assets/img/epoche-3-rinascimento.jpg', num: 'III', name: 'Il palazzo',    text: 'Una famiglia di mercanti costruisce il palazzo che vedete ancora oggi.' },
    { year: 1962, era: '',     img: 'assets/img/epoche-4-anni60.jpg',       num: 'IV',  name: 'La piazza',     text: 'Vespe, bar e gelati. Il palazzo diventa scuola, poi resta chiuso per vent’anni.' },
    { year: 2026, era: '',     img: 'assets/img/epoche-5-oggi.jpg',         num: 'V',   name: 'La dimora',     text: 'Restaurato pietra per pietra, riapre le porte. Questa volta, a chi viaggia.' },
  ];

  // Clip di trasformazione (Kling → tools/estrai.sh). null = dissolvenza segnaposto.
  const seqPath = n => i => `assets/seq/${n}/${String(i).padStart(4, '0')}.webp`;
  const TRANSITIONS = [
    { frames: 61, path: seqPath(1) },
    { frames: 61, path: seqPath(2) },
    { frames: 61, path: seqPath(3) },
    { frames: 61, path: seqPath(4) },
  ];

  // Ritmo della pista, in "unità" di scroll.
  const INTRO = 0.9, HOLD = 0.8, TRANS = 1.5, FINALE = 1.2;
  const SEGMENTS = [];
  {
    let at = 0;
    SEGMENTS.push({ type: 'intro', from: at, to: (at += INTRO) });
    EPOCHS.forEach((_, i) => {
      SEGMENTS.push({ type: 'hold', i, from: at, to: (at += HOLD) });
      if (i < EPOCHS.length - 1) SEGMENTS.push({ type: 'trans', i, from: at, to: (at += TRANS) });
    });
    SEGMENTS.push({ type: 'finale', from: at, to: (at += FINALE) });
  }
  const TOTAL = SEGMENTS[SEGMENTS.length - 1].to;

  // ---------- ambiente ----------
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;
  const useLens = finePointer && !reduced;

  const $ = s => document.querySelector(s);
  const canvas = $('.scene');
  const ctx = canvas.getContext('2d');
  const stage = $('.stage');
  const introEl = $('[data-intro]');
  const yearEl = $('.year');
  const eraEl = $('[data-era]');
  const finaleEl = $('[data-finale]');
  const fillEl = $('[data-fill]');
  const timelineEl = $('.timeline');

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const range = (v, a, b) => clamp((v - a) / (b - a));

  // ---------- immagini ----------
  // carica con 2 tentativi; se un'immagine manca il sito parte lo stesso
  function load(src, tries = 2) {
    return new Promise(res => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => res(im);
      im.onerror = () => (tries > 0 ? setTimeout(() => load(src, tries - 1).then(res), 400) : res(im));
      im.src = src;
    });
  }
  const images = [];
  const ready = Promise.all(EPOCHS.map((e, i) => load(e.img).then(im => (images[i] = im))));

  // sequenze: solo su schermi grandi e senza "riduci animazioni" (su telefono restano le dissolvenze).
  // Si caricano dopo le immagini principali, una clip alla volta, nell'ordine dello scroll.
  const useSeq = !reduced && matchMedia('(min-width: 721px)').matches;
  const sequences = TRANSITIONS.map(t => (t && useSeq ? { frames: [], loaded: 0, total: t.frames } : null));
  async function loadSequences() {
    for (let n = 0; n < TRANSITIONS.length; n++) {
      const t = TRANSITIONS[n], sq = sequences[n];
      if (!sq) continue;
      // 6 richieste alla volta
      let next = 0;
      const worker = async () => {
        while (next < t.frames) {
          const k = next++;
          sq.frames[k] = await load(t.path(k + 1), 1);
          sq.loaded++;
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
      needsDraw = true;
    }
  }
  const okImg = im => im && im.complete && im.naturalWidth > 0;

  // ---------- canvas ----------
  let W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = stage.clientWidth; H = stage.clientHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    lens.canvas.width = canvas.width; lens.canvas.height = canvas.height;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    lens.ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    needsDraw = true;
  }

  // disegna un'immagine "a riempimento" (cover) con zoom e spostamento
  function cover(c, im, scale = 1, alpha = 1, dx = 0, dy = 0) {
    if (!im || !im.naturalWidth) return;
    const r = Math.max(W / im.naturalWidth, H / im.naturalHeight) * scale;
    const w = im.naturalWidth * r, h = im.naturalHeight * r;
    c.globalAlpha = alpha;
    c.drawImage(im, (W - w) / 2 + dx, (H - h) / 2 + dy, w, h);
    c.globalAlpha = 1;
  }

  // ---------- lente del tempo ----------
  const lens = { canvas: document.createElement('canvas'), ctx: null, x: -999, y: -999, tx: -999, ty: -999, r: 0, tr: 0, on: false };
  lens.ctx = lens.canvas.getContext('2d');
  if (useLens) {
    stage.addEventListener('pointermove', e => {
      const b = stage.getBoundingClientRect();
      lens.tx = e.clientX - b.left; lens.ty = e.clientY - b.top;
      if (!lens.on) { lens.x = lens.tx; lens.y = lens.ty; }
      lens.on = true; needsDraw = true;
    });
    stage.addEventListener('pointerleave', () => { lens.on = false; needsDraw = true; });
  }

  function drawLens(state) {
    if (!useLens || lens.r < 1) return;
    // epoca mostrata dentro la lente: quella successiva (l'ultima mostra Roma)
    const target = state.epoch < EPOCHS.length - 1 ? state.epoch + 1 : 0;
    const c = lens.ctx;
    c.clearRect(0, 0, W, H);
    cover(c, images[target], state.scale);
    const g = c.createRadialGradient(lens.x, lens.y, lens.r * .55, lens.x, lens.y, lens.r);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
    ctx.drawImage(lens.canvas, 0, 0, W, H);
    // anello sottile
    ctx.beginPath(); ctx.arc(lens.x, lens.y, lens.r * .78, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(217,183,120,.55)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.font = '500 10px "Instrument Sans", sans-serif';
    ctx.fillStyle = 'rgba(243,236,224,.85)'; ctx.textAlign = 'center';
    ctx.fillText(String(EPOCHS[target].year), lens.x, lens.y + lens.r * .78 + 16);
  }

  // ---------- contatore anni ----------
  const digitsEl = $('[data-year]');
  const reels = [];
  for (let k = 3; k >= 0; k--) {
    const d = document.createElement('div'); d.className = 'digit';
    const reel = document.createElement('div'); reel.className = 'digit-reel';
    // 0..9 + 0 per il giro continuo
    reel.innerHTML = Array.from({ length: 11 }, (_, n) => `<span>${n % 10}</span>`).join('');
    d.appendChild(reel); digitsEl.appendChild(d);
    reels[k] = { d, reel };
  }
  function setYear(v) {
    // come un contachilometri: ogni cifra gira solo mentre quella sotto passa da 9 a 0
    for (let k = 0; k < 4; k++) {
      const p = Math.pow(10, k);
      const below = v % p;
      const frac = k === 0 ? v % 1 : Math.max(0, below - (p - 1));
      const pos = (Math.floor(v / p) % 10) + frac;
      reels[k].reel.style.transform = `translateY(${-pos}em)`;
    }
    reels[3].d.classList.toggle('is-off', v < 999.5);
  }

  // ---------- didascalie e linea del tempo ----------
  const capList = $('[data-captions]');
  const caps = EPOCHS.map(e => {
    const li = document.createElement('li'); li.className = 'caption';
    li.innerHTML = `<span class="eyebrow">${e.num} · ${e.year}${e.era ? ' ' + e.era : ''}</span><h3>${e.name}</h3><p>${e.text}</p>`;
    capList.appendChild(li); return li;
  });
  const marks = EPOCHS.map((_, i) => {
    const li = document.createElement('li'); li.style.left = `${(i / (EPOCHS.length - 1)) * 100}%`;
    $('[data-marks]').appendChild(li); return li;
  });

  // ---------- stato dal progresso ----------
  function stateAt(p) {
    const u = p * TOTAL;
    const seg = SEGMENTS.find(s => u <= s.to) || SEGMENTS[SEGMENTS.length - 1];
    const f = range(u, seg.from, seg.to);
    let epoch = 0, mix = 0; // epoca di partenza e quota verso la successiva
    if (seg.type === 'hold') epoch = seg.i;
    else if (seg.type === 'trans') { epoch = seg.i; mix = f; }
    else if (seg.type === 'finale') epoch = EPOCHS.length - 1;
    return { u, seg, f, epoch, mix, t: epoch + mix };
  }

  // ---------- disegno ----------
  let progress = 0, needsDraw = true, last = null;

  function render() {
    const s = stateAt(progress);
    const { seg, f, epoch, mix } = s;
    const m = reduced ? mix : easeInOut(mix);

    // camera: leggero zoom che si "ricarica" a ogni epoca
    // (sosta: lenta spinta in avanti; passaggio: torna indietro con un "respiro" a metà)
    let scale = 1;
    if (seg.type === 'hold') scale = 1 + .04 * f;
    else if (seg.type === 'trans') scale = lerp(1.04, 1, m) + .03 * Math.sin(Math.PI * m);
    else if (seg.type === 'finale') scale = 1.04;
    s.scale = reduced ? 1 : scale;

    ctx.clearRect(0, 0, W, H);
    const seq = seg.type === 'trans' ? sequences[epoch] : null;
    if (seq && seq.loaded === seq.total) {
      // clip vera: fotogramma corrente + sfumatura verso il successivo (fluido anche con 1 fotogramma su 2)
      const pos = mix * (seq.total - 1);
      const k = Math.floor(pos), fr = pos - k;
      const a = seq.frames[k], b = seq.frames[Math.min(k + 1, seq.total - 1)];
      if (okImg(a)) cover(ctx, a, s.scale); else cover(ctx, images[epoch], s.scale);
      if (fr > 0 && okImg(b)) cover(ctx, b, s.scale, fr);
    } else if (seg.type === 'trans') {
      // segnaposto: dissolvenza con respiro e bagliore a metà
      cover(ctx, images[epoch], s.scale);
      cover(ctx, images[epoch + 1], s.scale, m);
      if (!reduced) {
        const glow = Math.sin(Math.PI * m) * .22;
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = `rgba(255,214,160,${glow})`; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'source-over';
      }
    } else {
      cover(ctx, images[epoch], s.scale);
    }

    // lente
    const lensVisible = lens.on && seg.type === 'hold';
    lens.tr = lensVisible ? Math.min(150, W * .14) : 0;
    drawLens(s);

    // anno
    const y0 = EPOCHS[epoch].year, y1 = EPOCHS[Math.min(epoch + 1, EPOCHS.length - 1)].year;
    setYear(lerp(y0, y1, m));
    eraEl.textContent = m < .5 ? EPOCHS[epoch].era : EPOCHS[Math.min(epoch + 1, EPOCHS.length - 1)].era;

    // intro / anno / linea / finale
    const introOut = seg.type === 'intro' ? smooth(f) : 1;
    introEl.style.opacity = 1 - introOut;
    introEl.style.transform = `translateY(${-40 * introOut}px)`;
    const finIn = seg.type === 'finale' ? smooth(range(f, 0, .6)) : 0;
    yearEl.style.opacity = introOut * (1 - finIn);
    timelineEl.style.opacity = introOut * (1 - finIn);
    fillEl.style.transform = `scaleX(${s.t / (EPOCHS.length - 1)})`;
    marks.forEach((mk, i) => mk.classList.toggle('is-past', s.t >= i - .001));
    finaleEl.style.opacity = finIn;
    finaleEl.style.transform = `translateY(${30 * (1 - finIn)}px)`;
    finaleEl.classList.toggle('is-on', finIn > .5);

    // didascalie: compaiono nella sosta, svaniscono all'inizio del passaggio
    caps.forEach((c, i) => {
      let o = 0, y = 20;
      if (seg.type === 'hold' && seg.i === i) { o = 1; y = 0; }
      if (seg.type === 'trans' && seg.i === i) { o = 1 - range(f, 0, .3); y = -20 * (1 - o); }
      if (seg.type === 'trans' && seg.i === i - 1) { o = range(f, .75, 1); y = 20 * (1 - o); }
      c.style.opacity = o;
      c.style.transform = `translateY(${y}px)`;
      c.style.visibility = o > 0 ? 'visible' : 'hidden';
    });
  }

  function tick() {
    // la lente segue il mouse con un po' di ritardo
    if (useLens) {
      const k = .18;
      lens.x += (lens.tx - lens.x) * k; lens.y += (lens.ty - lens.y) * k;
      lens.r += (lens.tr - lens.r) * .14;
      if (Math.abs(lens.tr - lens.r) > .3 || lens.r > 1) needsDraw = true;
    }
    if (needsDraw || progress !== last) { render(); last = progress; needsDraw = false; }
  }

  // ---------- scroll ----------
  function start() {
    gsap.registerPlugin(ScrollTrigger);
    resize();
    addEventListener('resize', resize);

    if (!reduced && window.Lenis) {
      const lenis = new Lenis({ lerp: .085, smoothWheel: true });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
      document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
        const id = a.getAttribute('href');
        if (id.length < 2) { e.preventDefault(); lenis.scrollTo(0); return; }
        const el = document.querySelector(id);
        if (el) { e.preventDefault(); lenis.scrollTo(el); }
      }));
    }

    ScrollTrigger.create({
      trigger: '.track', start: 'top top', end: 'bottom bottom',
      onUpdate: st => { progress = st.progress; },
    });
    gsap.ticker.add(tick);

    // ingresso
    if (!reduced) {
      gsap.from('.intro > *', { y: 30, opacity: 0, duration: 1.2, stagger: .12, ease: 'power3.out', delay: .2 });
      gsap.from(canvas, { opacity: 0, scale: 1.04, duration: 1.8, ease: 'power2.out' });
    }
  }

  ready.then(() => { start(); loadSequences(); });
})();
