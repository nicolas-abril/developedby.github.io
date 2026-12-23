// The crow. The site works without this file: the crow just stands still, the
// dot of "nicolas." stays put and the "Caw!" bubble is shown by CSS.
//
// With JS the crow is a small puppet (head, wings and legs move separately, see
// partials/crow.html) animated frame by frame:
//  - home: flies in from the corner, lands by "nicolas.", picks the dot up in
//    its beak, carries it below the nav, drops it, caws, then pecks at it,
//    looks around and preens while you pick a page;
//  - other pages: lives in the bottom-left corner (preens, hops, pecks the
//    ground, caws...); on the about page it perches on the photo frame, on
//    the blog it stands by a post (jumping between posts), and on the contact
//    page it pecks the Send button and the message being written, sometimes
//    eating a letter;
//  - between pages it flies from where it was on the previous page.
// Clicking the crow makes it caw (bubble, open beak and sound) as soon as it
// finishes its current move. On its own, the home crow caws with sound once.
(function () {

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- Sound: a real caw -----------------------------------------------------
  // Browsers only allow sound after the visitor interacts with the page, and
  // some (Safari, Firefox) only count it when the audio is started or resumed
  // inside that very click. So every click/tap/key press resumes a Web Audio
  // context (and plays one silent sample in it); once running, the context can
  // play the caw at any later moment, e.g. when the crow finishes a move.
  const soundUrl = new URL('sounds/caw.mp3?v=5', document.currentScript.src).href; // bump v when the file changes
  const AC = window.AudioContext || window.webkitAudioContext;
  let actx = null, cawBuffer = null, cawLoad = null, soundPlayed = false;
  function unlockSound() {
    if (!AC) return;
    try {
      if (!actx) {
        actx = new AC();
        cawLoad = fetch(soundUrl)
          .then((r) => r.arrayBuffer())
          .then((data) => new Promise((ok, fail) => actx.decodeAudioData(data, ok, fail)))
          .then((b) => { cawBuffer = b; })
          .catch(() => {});
      }
      if (actx.state !== 'running') actx.resume();
      const blip = actx.createBufferSource();
      blip.buffer = actx.createBuffer(1, 1, 22050);
      blip.connect(actx.destination);
      blip.start(0);
    } catch (e) {}
  }
  for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) {
    window.addEventListener(ev, unlockSound, { capture: true, passive: true });
  }
  function htmlAudioCaw() {
    try { const a = new Audio(soundUrl); a.play().catch(() => {}); } catch (e) {}
  }
  function playSound(again) {
    if (soundPlayed && !again) return;
    if (!actx) { htmlAudioCaw(); return; } // no interaction yet (or no Web Audio)
    Promise.resolve(cawLoad).then(() => {
      if (!cawBuffer) { htmlAudioCaw(); return; }
      if (actx.state !== 'running') actx.resume();
      const src = actx.createBufferSource();
      src.buffer = cawBuffer;
      src.connect(actx.destination);
      src.start(0);
      soundPlayed = true;
    });
  }

  function say(el, text, ms) {
    const bubble = el.querySelector('.crow-bubble');
    if (!bubble) return;
    bubble.textContent = text;
    el.classList.add('cawing');
    clearTimeout(el._sayTimer);
    el._sayTimer = setTimeout(() => el.classList.remove('cawing'), ms || 1600);
  }

  // --- Small math kit (2D affine matrices, SVG order [a b c d e f]) -------------
  const rad = (d) => (d * Math.PI) / 180;
  const mul = (m, n) => [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
  ];
  const T = (x, y) => [1, 0, 0, 1, x, y];
  const R = (d) => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [c, s, -s, c, 0, 0]; };
  const S = (x, y) => [x, 0, 0, y, 0, 0];
  const about = (p, m) => mul(T(p[0], p[1]), mul(m, T(-p[0], -p[1])));
  const apply = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
  const mstr = (m) => `matrix(${m.map((v) => +v.toFixed(4)).join(' ')})`;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const ease = {
    inOut: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
    out: (t) => Math.sin((t * Math.PI) / 2),
    in: (t) => 1 - Math.cos((t * Math.PI) / 2),
    linear: (t) => t,
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const bez = (a, b, c, d, t) => {
    const u = 1 - t;
    return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]);
  };
  const bezD = (a, b, c, d, t) => {
    const u = 1 - t;
    return [0, 1].map((i) => 3 * u * u * (b[i] - a[i]) + 6 * u * t * (c[i] - b[i]) + 3 * t * t * (d[i] - c[i]));
  };

  // Points of the drawing, in SVG units (viewBox 0 0 640 512, crow facing right).
  const FEET = [370, 512];
  const NECK = [440, 150];
  const SHOULDER = [400, 160];
  const WING_ROOT = [395, 170]; // shoulder of the open wing
  const HIP_B = [284, 360];
  const HIP_F = [379, 360];
  const BEAK = [624, 90];
  const TIP = [636, 82];       // very tip of the beak
  const JAW = [515, 100];      // hinge of the lower half of the beak
  const HOLD = [608, 118];     // where something held in the beak sits
  const HOLD_SIZE = 64;        // and how big it can be (SVG units)

  // --- Animation loop: tweens first, then every crow and dot is drawn ---------
  const tweens = new Set();
  const actors = [];
  let lastNow = performance.now();
  function tween(ms, fn, ez = ease.inOut) {
    return new Promise((res) => tweens.add({ t0: performance.now(), ms, fn, ez, res }));
  }
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, now - lastNow) / 1000);
    lastNow = now;
    for (const tw of [...tweens]) {
      const t = clamp((now - tw.t0) / tw.ms, 0, 1);
      tw.fn(tw.ez(t), t);
      if (t >= 1) { tweens.delete(tw); tw.res(); }
    }
    for (const a of actors) a.render(dt);
    requestAnimationFrame(frame);
  }

  // --- The crow puppet --------------------------------------------------------
  function Crow(el) {
    const q = (s) => el.querySelector(s);
    const parts = {
      pose: q('.crow-pose'), head: q('.crow-head'), wingF: q('.crow-wing-folded'),
      wing: q('.crow-wing'), legB: q('.crow-leg-back'), legF: q('.crow-leg-front'),
      jaw: q('.crow-jaw'),
    };
    // Pose. Position is the feet, in viewport px; s = px per SVG unit.
    const P = {
      x: 0, y: 0, s: 1, face: 1, rot: 0, sq: 0, head: 0, hx: 0, hy: 0, jaw: 0,
      wing: 0, legB: 0, legF: 0, flapping: false, flapHz: 3, phase: 0, flap: 1,
      anchor: null, ax: 0, ay: 0,
    };
    let u0 = 1;
    let pinned = true;
    const measure = () => { u0 = (el.offsetWidth || 60) / 640; };

    const poseM = (p = P) => about(FEET, mul(R(p.rot), S(p.face * (1 + 0.08 * p.sq), 1 - 0.16 * p.sq)));
    const headM = (p = P) => mul(T(p.hx, p.hy), about(NECK, R(p.head)));

    // A point of the head (beak tip by default) relative to the feet, in px.
    function beakOffset(p, point = BEAK) {
      const w = apply(poseM(p), apply(headM(p), point));
      return [p.s * (w[0] - FEET[0]), p.s * (w[1] - FEET[1])];
    }

    return {
      el, P, measure, busy: false,
      height: () => P.s * 512,
      beak() { const o = beakOffset(P); return [P.x + o[0], P.y + o[1]]; },
      hold() { const o = beakOffset(P, HOLD); return [P.x + o[0], P.y + o[1]]; },
      holdSize: () => HOLD_SIZE * P.s,
      // Lean + head angle that puts the beak tip (or `point`) on the spot
      // (dx, dy) px from the feet.
      peckAt(face, dx, dy, point = BEAK, s = P.s) {
        let best = null;
        for (let lean = 0; lean <= 60; lean += 1) {
          for (let head = 0; head <= 115; head += 1) {
            const o = beakOffset({ ...P, s, face, rot: face * lean, head, hx: 0, hy: 0, sq: 0 }, point);
            const err = Math.hypot(o[0] - dx, o[1] - dy) + lean * 0.01;
            if (!best || err < best.err) best = { lean, head, dx: o[0], err };
          }
        }
        return best;
      },
      // A forward jab (lean + head angle) for pecking a wall `height` px tall:
      // the beak stays at wall height and only moves forward, so the crow can
      // stand where the beak's furthest point just touches the wall.
      jabPlan(face, height, s = P.s) {
        const reach = (lean, head) => beakOffset({ ...P, s, face, rot: face * lean, head, hx: 0, hy: 0, sq: 0 });
        let best = null;
        for (let lean = 0; lean <= 40; lean += 2) {
          for (let head = -20; head <= 70; head += 2) {
            const end = reach(lean, head);
            if (end[1] < -0.85 * height || end[1] > -0.2 * height) continue;
            // furthest the beak gets on the way (pecks tween both angles together)
            let far = 0;
            for (let i = 1; i <= 12; i++) far = Math.max(far, face * reach((lean * i) / 12, (head * i) / 12)[0]);
            const gain = face * end[0] - face * reach(0, 0)[0];
            if (far - face * end[0] > 0.5 || gain < 3) continue;
            if (!best || gain > best.gain) best = { lean, head, dx: end[0], gain };
          }
        }
        return best || { lean: 10, head: 20, dx: face * 30 * s, gain: 0 };
      },
      // Lean + head angle that puts the beak (or `point`) `dy` px below the feet
      // level (negative = above), and how far in front of the feet it ends up.
      peckPlan(face, dy, point = BEAK, s = P.s) {
        let best = null;
        for (let lean = 0; lean <= 60; lean += 2) {
          for (let head = 0; head <= 115; head += 2) {
            const p = { ...P, s, face, rot: face * lean, head, hx: 0, hy: 0, sq: 0 };
            const o = beakOffset(p, point);
            const err = Math.abs(o[1] - dy) + lean * 0.04;
            if (!best || err < best.err) best = { lean, head, dx: o[0], err };
          }
        }
        return best;
      },
      render(dt) {
        if (P.anchor) { const a = P.anchor(); P.x = a[0] + P.ax; P.y = a[1] + P.ay; }
        if (P.flapping) {
          P.phase += dt * P.flapHz * Math.PI * 2;
          // The open wing is drawn pointing back; it beats between 55° up and 35° down.
          P.flap = 10 + 45 * Math.sin(P.phase);
        }
        const k = P.s / u0;
        // Perched on something that scrolls with the page (a button, a post...),
        // the crow is placed in page coordinates, so the browser scrolls it
        // together with that thing. Perched in the fixed corner, or before it
        // perches anywhere, it is placed in viewport coordinates.
        if (P.anchor) pinned = !!(P.anchor.fixed && P.anchor.fixed());
        // (The stage may not sit at the page's origin: <body> is centered and
        // positioned, so measure where it is.)
        let sx = 0, sy = 0;
        if (!pinned) { const o = el.parentElement.getBoundingClientRect(); sx = -o.left; sy = -o.top; }
        el.style.position = pinned ? 'fixed' : 'absolute';
        el.style.transform = `translate(${P.x - P.s * FEET[0] + sx}px, ${P.y - P.s * FEET[1] + sy}px) scale(${k})`;
        parts.pose.setAttribute('transform', mstr(poseM()));
        parts.head.setAttribute('transform', mstr(headM()));
        parts.legB.setAttribute('transform', mstr(about(HIP_B, R(P.legB))));
        parts.legF.setAttribute('transform', mstr(about(HIP_F, R(P.legF))));
        parts.jaw.setAttribute('transform', mstr(about(JAW, R(P.jaw))));
        parts.wingF.setAttribute('transform', mstr(about(SHOULDER, R(P.wing))));
        parts.wingF.style.display = P.flapping ? 'none' : '';
        parts.wing.style.display = P.flapping ? 'inline' : 'none';
        if (P.flapping) parts.wing.setAttribute('transform', mstr(about(WING_ROOT, R(P.flap))));
      },
    };
  }

  // Tween some pose values.
  // Tween some values of a crow's pose (or of any object, like the dot).
  function to(c, target, ms, ez = ease.inOut) {
    const o = c.P || c;
    const from = {};
    for (const k in target) from[k] = o[k];
    return tween(ms, (e) => { for (const k in target) o[k] = lerp(from[k], target[k], e); }, ez);
  }
  const rest = (c, ms = 250) => to(c, { rot: 0, head: 0, hx: 0, hy: 0, wing: 0, legB: 0, legF: 0, sq: 0, jaw: 0 }, ms);

  // --- Moves ------------------------------------------------------------------
  async function takeoff(c) {
    await to(c, { sq: 0.8, rot: c.P.face * 8, head: -8 }, 180, ease.out);
    c.P.flapping = true; c.P.flapHz = 4.5;
    await to(c, { sq: 0, legB: 50, legF: 50 }, 90, ease.out);
  }

  // Fly to target() (feet position, may move while flying). Smooth bezier arc;
  // the body banks with the path, faces where it goes and flares to land.
  async function fly(c, target, { ms = 1400, lift = 70, endS, land = true } = {}) {
    const P = c.P;
    if (!P.flapping) await takeoff(c);
    const p0 = [P.x, P.y];
    const s0 = P.s, s1 = endS || P.s;
    P.anchor = null;
    await tween(ms, (e, t) => {
      const p3 = target();
      const top = Math.min(p0[1], p3[1]) - lift;
      const dx = p3[0] - p0[0];
      const p1 = [p0[0] + dx * 0.15, lerp(p0[1], top, 0.9)];
      const p2 = [p3[0] - dx * 0.3, lerp(p3[1], top, 0.75)];
      const pos = bez(p0, p1, p2, p3, e);
      const vel = bezD(p0, p1, p2, p3, e);
      P.x = pos[0]; P.y = pos[1]; P.s = lerp(s0, s1, e);
      if (Math.abs(vel[0]) > 2) {
        const want = vel[0] > 0 ? 1 : -1;
        P.face = clamp(P.face + (want - P.face) * 0.12, -1, 1);
      }
      const dir = P.face >= 0 ? 1 : -1;
      const climb = clamp((Math.atan2(-vel[1], Math.abs(vel[0]) + 1) * 180) / Math.PI, -45, 45);
      const flare = land ? clamp((t - 0.82) / 0.18, 0, 1) : 0;
      P.rot = dir * lerp(-climb * 0.45, -20, flare);
      P.legB = P.legF = lerp(60, -10, flare);
      P.head = lerp(climb * 0.15, -5, flare);
      P.flapHz = flare > 0 ? 5.5 : climb < -12 ? 2 : 3.6;
    }, ease.inOut);
    P.face = P.face >= 0 ? 1 : -1;
    if (land) await touchdown(c, target);
  }

  async function touchdown(c, anchor) {
    const P = c.P;
    P.anchor = anchor; P.ax = 0; P.ay = 0;
    P.flapping = false;
    await to(c, { sq: 1, rot: P.face * 6, legB: 0, legF: 0, head: 6 }, 110, ease.out);
    await to(c, { sq: 0, rot: 0, head: 0 }, 260, ease.inOut);
  }

  async function hop(c, { turn = false, height = 0.16 } = {}) {
    const P = c.P, h = c.height();
    const face0 = P.face >= 0 ? 1 : -1;
    await to(c, { sq: 0.7 }, 100, ease.out);
    const up = to(c, { sq: 0, ay: P.ay - h * height }, 170, ease.out);
    const spin = turn ? to(c, { face: -face0 }, 300, ease.inOut) : null;
    await up;
    await to(c, { ay: 0 }, 170, ease.in);
    if (spin) await spin;
    await to(c, { sq: 0.6 }, 70, ease.out);
    await to(c, { sq: 0 }, 140);
    if (turn) P.face = -face0;
  }

  // Jump (with a couple of wing beats) to another spot, which becomes home.
  async function jumpTo(c, target, ms = 560) {
    const P = c.P, h = c.height();
    const from = [P.x, P.y];
    await to(c, { sq: 0.8, head: -6 }, 140, ease.out);
    P.anchor = null;
    P.flapping = true; P.flapHz = 6;
    await tween(ms, (e, t) => {
      const p = target();
      const apex = Math.min(from[1], p[1]) - 0.45 * h;
      const ctl = 2 * apex - (from[1] + p[1]) / 2;
      const want = p[0] - from[0];
      if (Math.abs(want) > 4) P.face = clamp(P.face + ((want > 0 ? 1 : -1) - P.face) * 0.2, -1, 1);
      P.x = lerp(from[0], p[0], e);
      P.y = (1 - e) * (1 - e) * from[1] + 2 * (1 - e) * e * ctl + e * e * p[1];
      P.sq = 0;
      P.legB = P.legF = 35 * Math.sin(Math.PI * t);
    }, ease.inOut);
    P.face = P.face >= 0 ? 1 : -1;
    await touchdown(c, target);
  }

  // Turn to face `dir` (1 right, -1 left) with a little hop, if needed.
  async function faceTo(c, dir) {
    if ((c.P.face >= 0 ? 1 : -1) !== dir) await hop(c, { turn: true, height: 0.1 });
  }

  async function look(c) {
    for (let i = 0, n = 1 + Math.floor(rand(0, 3)); i < n; i++) {
      await to(c, { head: rand(-22, 14) }, rand(180, 320));
      await sleep(rand(250, 700));
    }
    await to(c, { head: 0 }, 220);
  }

  async function peck(c, plan, times, onHit) {
    const P = c.P;
    for (let i = 0; i < times; i++) {
      await to(c, { rot: P.face * plan.lean, head: plan.head }, 150, ease.in);
      if (onHit) onHit(i);
      await to(c, { rot: P.face * plan.lean * 0.4, head: plan.head * 0.45 }, 140, ease.out);
    }
    await rest(c, 220);
  }

  async function preen(c) {
    await to(c, { wing: 24, head: 160, hx: -95, hy: 40, rot: c.P.face * -4 }, 380);
    // two slow nudges under the wing
    await tween(rand(1200, 1700), (e, t) => {
      c.P.head = 160 + 8 * Math.sin(t * Math.PI * 4);
    }, ease.linear);
    await rest(c, 400);
  }

  async function scratch(c) {
    await to(c, { head: 62, legF: -72, rot: c.P.face * 6, sq: 0.15 }, 320);
    // three slow strokes of the foot
    await tween(rand(1100, 1400), (e, t) => {
      c.P.legF = -72 + 10 * Math.sin(t * Math.PI * 6);
    }, ease.linear);
    await rest(c, 300);
  }

  // withSound: true = only if no caw sound played yet on this page, 'always' = yes.
  async function caw(c, withSound) {
    // caw.mp3 starts with 0.4 s of near-silence: some audio outputs (Bluetooth,
    // power-saving sound cards) take that long to wake up and would swallow a
    // short sound. So the sound starts first and the beak opens on the caw.
    if (withSound) { playSound(withSound === 'always'); await sleep(280); }
    await to(c, { head: -24, rot: c.P.face * -5, jaw: 34 }, 140, ease.out);
    say(c.el, 'Caw!');
    await sleep(420);
    await to(c, { jaw: 0 }, 140);
    await to(c, { head: 0, rot: 0 }, 260);
  }

  // Run idle moves forever, unless something else (c.busy) is going on. A click
  // on the crow (c.wantsCaw) makes it caw as soon as it finishes what it's doing.
  async function idleLoop(c, moves) {
    for (;;) {
      const until = performance.now() + rand(1200, 3200);
      while (performance.now() < until && !c.wantsCaw && !c.next) await sleep(80);
      if (c.busy || document.hidden) continue;
      if (c.next) {
        const move = c.next; c.next = null; c.busy = true;
        try { await move(); } finally { c.busy = false; }
        continue;
      }
      if (c.wantsCaw) {
        c.wantsCaw = false; c.busy = true;
        try { await caw(c, 'always'); } finally { c.busy = false; }
        continue;
      }
      let r = Math.random();
      for (const [weight, move] of moves) {
        if ((r -= weight) <= 0) {
          c.busy = true;
          try { await move(); } finally { c.busy = false; }
          break;
        }
      }
    }
  }

  // --- Where things are -------------------------------------------------------
  const restOf = (box) => {
    const at = () => {
      const r = box.getBoundingClientRect();
      return [r.left + (r.width * FEET[0]) / 640, r.bottom];
    };
    at.fixed = () => getComputedStyle(box).position === 'fixed';
    return at;
  };
  const pxPerUnit = (box) => box.getBoundingClientRect().width / 640;

  // Remember where the crow is when leaving, so the next page starts there.
  function rememberOnLeave(c) {
    window.addEventListener('pagehide', () => {
      try {
        sessionStorage.setItem('crow', JSON.stringify({
          x: c.P.x, y: c.P.y, s: c.P.s, face: c.P.face >= 0 ? 1 : -1, t: Date.now(),
        }));
      } catch (e) {}
    });
  }
  function previousPosition() {
    try {
      const v = JSON.parse(sessionStorage.getItem('crow') || 'null');
      sessionStorage.removeItem('crow');
      if (v && Date.now() - v.t < 5000) return v;
    } catch (e) {}
    return null;
  }

  // --- The dot of "nicolas." --------------------------------------------------
  // A small square drawn exactly over the "." glyph, which the crow can carry.
  function makeDot(glyph) {
    const style = getComputedStyle(glyph);
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0;margin:0;vertical-align:baseline';
    glyph.parentNode.insertBefore(probe, glyph);
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const m = ctx.measureText('.');
    const fontSize = parseFloat(style.fontSize);
    // The period is round: use its ink height for both sides.
    const h = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || fontSize * 0.2;
    const w = h;
    const inkW = (m.actualBoundingBoxRight + m.actualBoundingBoxLeft) || h;
    const size = { w, h };
    // Where the glyph's ink is, in the viewport.
    const inGlyph = () => {
      const g = glyph.getBoundingClientRect();
      const baseline = probe.getBoundingClientRect().top;
      const left = isFinite(m.actualBoundingBoxLeft) ? g.left - m.actualBoundingBoxLeft : g.left + (g.width - inkW) / 2;
      const top = isFinite(m.actualBoundingBoxAscent) ? baseline - m.actualBoundingBoxAscent : baseline - h;
      return { x: left + inkW / 2, y: top + h / 2, baseline };
    };
    const el = document.createElement('div');
    el.className = 'dot-token';
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.display = 'none';
    document.body.appendChild(el);

    const D = { mode: 'glyph', x: 0, y: 0, vy: 0, at: null, ay: 0, k: 1, size, inGlyph, carrier: null };
    D.render = (dt) => {
      if (D.mode === 'glyph') return;
      if (D.mode === 'carried') {
        const b = D.carrier.hold(); D.x = b[0]; D.y = b[1];
      } else if (D.mode === 'falling') {
        const ground = D.at();
        D.vy += 2600 * dt;
        D.y += D.vy * dt;
        D.x += (ground[0] - D.x) * Math.min(1, dt * 8);
        const floor = ground[1] - h / 2;
        D.k = Math.min(1, D.k + dt * 3);
        if (D.y >= floor) {
          D.y = floor;
          if (Math.abs(D.vy) < 160) D.mode = 'ground';
          else D.vy = -D.vy * 0.32;
        }
      } else if (D.mode === 'ground') {
        D.k = Math.min(1, D.k + dt * 3);
        const g = D.at(); D.x = g[0]; D.y = g[1] - (h / 2) * D.k + D.ay;
      }
      el.style.transform = `translate(${D.x - w / 2}px, ${D.y - h / 2}px) scale(${D.k})`;
    };
    D.show = () => { el.style.display = 'block'; glyph.classList.add('eaten'); };
    return D;
  }

  // --- Pages ------------------------------------------------------------------
  async function homePage(c, box) {
    const P = c.P;
    const glyph = document.querySelector('.home-dot');
    const restAt = restOf(box);
    await Promise.race([document.fonts ? document.fonts.ready : sleep(0), sleep(1500)]);

    const dot = makeDot(glyph);
    actors.push(dot);
    c.busy = true;

    // Start where the crow was on the previous page, or past the bottom-left corner.
    const homeS = pxPerUnit(box);
    const prev = previousPosition();
    P.s = homeS;
    if (prev) { P.x = prev.x; P.y = prev.y; P.s = prev.s; P.face = prev.face; }
    else { P.x = -0.6 * c.height(); P.y = window.innerHeight + 0.5 * c.height(); P.face = 1; }
    P.flapping = true;
    root.classList.remove('crow-pending');

    // 1. Fly to the dot, land just to its right and turn to face it.
    const g = dot.inGlyph();
    const grab = c.peckPlan(-1, g.y - g.baseline, HOLD, homeS);
    const perchAt = () => { const d = dot.inGlyph(); return [d.x - grab.dx, d.baseline]; };
    await fly(c, perchAt, { ms: 1500, lift: 110, endS: homeS });
    if (P.face > 0) await hop(c, { turn: true, height: 0.1 });
    await to(c, { head: -12 }, 220);
    await sleep(160);

    // 2. Open the beak and pick the dot up.
    await to(c, { rot: P.face * grab.lean, head: grab.head, sq: 0.1, jaw: 38 }, 380);
    dot.carrier = c; dot.mode = 'carried'; dot.show();
    const heldK = Math.min(1, c.holdSize() / dot.size.h);
    await Promise.all([to(dot, { k: heldK }, 160), to(c, { jaw: 26 }, 160)]);
    await to(c, { rot: 0, head: -10, sq: 0 }, 300);
    await sleep(200);

    // 3. Carry it below the nav and land with it still in the beak.
    await fly(c, restAt, { ms: 1300, lift: 40 });

    // 4. Put it down in front of its feet.
    const place = c.peckPlan(P.face, -dot.size.h / 2, HOLD);
    dot.at = () => { const r = restAt(); return [r[0] + place.dx, r[1]]; };
    await to(c, { rot: P.face * place.lean, head: place.head }, 340);
    const h0 = c.hold();
    dot.x = h0[0]; dot.y = h0[1]; dot.vy = 0; dot.mode = 'falling';
    await to(c, { jaw: 40 }, 110);
    await to(c, { rot: 0, head: -6, jaw: 0 }, 300);
    // Pecks hit the top of the dot with the tip of the beak.
    const ground = c.peckAt(P.face, place.dx, -dot.size.h, TIP);
    await sleep(150);

    // 5. Hang around the dot.
    c.busy = false;
    const peckDot = () => peck(c, ground, 2 + Math.floor(rand(0, 2)));
    idleLoop(c, [
      [0.4, peckDot],
      [0.25, () => look(c)],
      [0.2, () => preen(c)],
      [0.15, () => scratch(c)],
    ]);
  }

  // Moves every perched crow can do.
  function commonMoves(c) {
    const groundPeck = () => c.peckPlan(c.P.face >= 0 ? 1 : -1, -4);
    return [
      [0.18, () => look(c)],
      [0.18, () => preen(c)],
      [0.16, () => hop(c, { turn: Math.random() < 0.4 })],
      [0.16, () => peck(c, groundPeck(), 2 + Math.floor(rand(0, 3)))],
      [0.14, () => scratch(c)],
      [0.08, async () => { await hop(c); await hop(c, { turn: true }); }],
    ];
  }
  // Scale a list of weighted moves so they add up to `total`.
  const share = (moves, total) => moves.map(([w, m]) => [w * total, m]);

  // Where the crow lives on this page, which way it likes to face, and what it does.
  function pageSetup(c, cornerAt, s) {
    // About: on the photo frame.
    const frame = document.querySelector('.photo-frame');
    if (frame) {
      return {
        spot: () => { const r = frame.getBoundingClientRect(); return [r.left + r.width * 0.68, r.top + 3]; },
        moves: commonMoves(c),
      };
    }

    // Blog: left of the last post, jumping to the one above or below now and then.
    const items = [...document.querySelectorAll('#blog-list li')];
    const list = document.querySelector('#blog-list-container');
    if (items.length && list) {
      // Is there room for the whole crow left of the list? (Not on phones.)
      const roomLeft = () => list.getBoundingClientRect().left > (BEAK[0] + 20) * c.P.s;
      const postAt = (i) => () => {
        const r = items[i].getBoundingClientRect(), box = list.getBoundingClientRect();
        const x = box.left - (BEAK[0] - FEET[0]) * c.P.s - 6;
        return [Math.max(x, (FEET[0] + 10) * c.P.s), r.bottom - 1];
      };
      // Without room it perches on the list's top border instead, hopping along it.
      let edgeX = 0.15;
      const edgeAt = () => () => {
        const box = list.getBoundingClientRect();
        return [box.left + box.width * edgeX, box.top + 1];
      };
      let at = items.length - 1;
      if (!roomLeft()) {
        const page = { spot: edgeAt(), face: 1 };
        const walk = async () => {
          edgeX = clamp(edgeX + rand(-0.2, 0.2), 0.1, 0.6);
          await jumpTo(c, edgeAt());
          await faceTo(c, Math.random() < 0.7 ? 1 : -1);
        };
        page.moves = [...share(commonMoves(c), 0.8), [0.2, walk]];
        return page;
      }
      const page = { spot: postAt(at), face: 1 };
      const jump = async () => {
        if (items.length < 2) return hop(c);
        const next = at === 0 ? 1 : at === items.length - 1 ? at - 1 : at + (Math.random() < 0.5 ? -1 : 1);
        at = next;
        await jumpTo(c, postAt(at));
        await faceTo(c, 1);
      };
      page.moves = [...share(commonMoves(c), 0.75), [0.25, jump]];
      return page;
    }

    // Projects: on the footer, knocking the letters of the two names down.
    const names = document.body.classList.contains('page-projects') && [...document.querySelectorAll('.footer-signature a')];
    if (names && names.length) return namesSetup(c, names, cornerAt);

    // Contact: next to the Send button, pecking it, and visiting the message.
    const button = document.querySelector('.contact-form button');
    const text = document.querySelector('.contact-form textarea');
    if (button && text) return contactSetup(c, button, text, s);

    return { spot: cornerAt, face: 1, moves: commonMoves(c), corner: true };
  }

  // Projects page: the crow lands on the footer and pecks the letters of
  // "Gabriel Vérité" and "Nicolas Abril", one name and then the other, in a
  // random order. Pecked letters sometimes fall. It only stands on letters
  // that are still there (if none is close enough, it pecks while hovering).
  // When every letter is down it goes back to its corner.
  function namesSetup(c, links, cornerAt) {
    const names = links.map((a) => {
      const text = a.textContent;
      a.textContent = '';
      const letters = [];
      for (const ch of text) {
        if (!/\S/.test(ch)) { a.appendChild(document.createTextNode(ch)); continue; }
        const el = document.createElement('span');
        el.className = 'name-letter';
        el.textContent = ch;
        a.appendChild(el);
        letters.push({ el, ch, fallen: false });
      }
      return letters;
    });
    const all = names.flat();
    const rect = (L) => L.el.getBoundingClientRect();
    const FEET_LEVEL = 0.2;   // feet on the letters' cap line (fraction of the box)
    const PECK_LEVEL = 0.45;  // beak hits around the x-height
    const standOn = (L, off) => () => { const r = rect(L); return [r.left + off, r.top + r.height * FEET_LEVEL]; };
    const letterUnder = (x, top) => all.find((L) => {
      if (L.fallen) return false;
      const r = rect(L);
      return x >= r.left - 1 && x <= r.right + 1 && Math.abs(r.top - top) < r.height / 2;
    });
    const plans = {};
    const peckPlanFor = (face) => {
      if (!plans[face]) {
        const r = rect(all[0]);
        plans[face] = c.peckPlan(face, r.height * (PECK_LEVEL - FEET_LEVEL), TIP);
      }
      return plans[face];
    };

    // Where to stand (on a letter still up) to peck letter T, if anywhere.
    function standFor(T) {
      const r = rect(T);
      const faces = Math.random() < 0.5 ? [1, -1] : [-1, 1];
      for (const face of faces) {
        const plan = peckPlanFor(face);
        const x = r.left + r.width / 2 - plan.dx;
        const S = letterUnder(x, r.top);
        if (S && S !== T) return { face, plan, at: standOn(S, x - rect(S).left) };
      }
      return null;
    }

    function drop(T) {
      T.fallen = true;
      const r = rect(T);
      const cs = getComputedStyle(T.el);
      const el = document.createElement('div');
      el.className = 'falling-letter';
      el.textContent = T.ch;
      el.style.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      document.body.appendChild(el);
      T.el.style.visibility = 'hidden';
      const L = { x: r.left, y: r.top, vx: rand(-60, 60), vy: -rand(60, 160), a: 0, va: rand(-400, 400) };
      const actor = {
        render(dt) {
          L.vy += 1800 * dt; L.x += L.vx * dt; L.y += L.vy * dt; L.a += L.va * dt;
          el.style.transform = `translate(${L.x}px, ${L.y}px) rotate(${L.a}deg)`;
          if (L.y > window.innerHeight + 60) { el.remove(); actors.splice(actors.indexOf(actor), 1); }
        },
      };
      actors.push(actor);
    }
    function wobble(T) {
      T.el.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(2px) rotate(-6deg)' }, { transform: 'translateY(0)' }],
        { duration: 180 });
    }

    async function goTo(at, face) {
      const p = at();
      const d = Math.hypot(p[0] - c.P.x, p[1] - c.P.y);
      if (c.P.flapping) await fly(c, at, { ms: clamp(d * 4, 400, 900), lift: 15 });
      else if (d < 3) { c.P.anchor = at; c.P.ax = 0; c.P.ay = 0; }
      else if (d < 160) await jumpTo(c, at, clamp(d * 6, 360, 650));
      else await fly(c, at, { ms: clamp(d * 2.2, 800, 1600), lift: 40 });
      await faceTo(c, face);
    }

    // Swallow letter T: bend over it with the beak open and gulp it down.
    async function swallow(T, plan) {
      T.fallen = true;
      await to(c, { jaw: 30 }, 150);
      await to(c, { rot: c.P.face * plan.lean, head: plan.head }, 220, ease.in);
      const r = rect(T);
      const cs = getComputedStyle(T.el);
      T.el.style.visibility = 'hidden';
      await gulp(c, T.ch, r.left + r.width / 2, r.top + r.height / 2,
        `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`);
    }

    // Peck letter T a few times. Half the time it stays up; otherwise it is
    // knocked down or swallowed (a coin toss decides which).
    async function knock(T, plan, mustGo) {
      const n = 1 + Math.floor(rand(0, 3));
      const goes = mustGo || Math.random() < 0.5;
      const swallowIt = goes && Math.random() < 0.5;
      const pecks = swallowIt ? n - 1 : n;
      if (pecks > 0) await peck(c, plan, pecks, (i) => { if (goes && !swallowIt && i === pecks - 1) drop(T); else wobble(T); });
      if (swallowIt) await swallow(T, plan);
    }

    // Nowhere to stand: hover next to the letter and peck it down.
    async function hoverKnock(T) {
      const face = c.P.x < rect(T).left ? 1 : -1;
      const plan = peckPlanFor(face);
      const at = () => { const r = rect(T); return [r.left + r.width / 2 - plan.dx, r.top + r.height * FEET_LEVEL - 2]; };
      await fly(c, at, { ms: 700, lift: 20, land: false });
      c.P.anchor = at; c.P.ax = 0; c.P.ay = 0; c.P.flapHz = 5;
      c.P.face = face;
      await knock(T, plan, true);
    }

    async function run() {
      const order = Math.random() < 0.5 ? [0, 1] : [1, 0];
      for (const n of order) {
        for (let guard = 0; guard < 300 && names[n].some((L) => !L.fallen); guard++) {
          if (c.wantsCaw && !c.P.flapping) { c.wantsCaw = false; await caw(c, 'always'); }
          const left = names[n].filter((L) => !L.fallen);
          const T = left[Math.floor(rand(0, left.length))];
          const stand = standFor(T);
          if (stand) {
            await goTo(stand.at, stand.face);
            await knock(T, stand.plan);
          } else {
            await hoverKnock(T);
          }
          if (!c.P.flapping && Math.random() < 0.25) await (Math.random() < 0.5 ? look(c) : scratch(c));
          await sleep(rand(250, 700));
        }
      }
      // Everything is down: back to the corner.
      await sleep(300);
      await fly(c, cornerAt, { ms: 1500, lift: 60 });
      await faceTo(c, 1);
    }

    return { spot: cornerAt, face: 1, corner: true, run, moves: commonMoves(c) };
  }

  function contactSetup(c, button, text, s) {
    let btnPlan = null;
    const plan = () => btnPlan || (btnPlan = c.jabPlan(-1, button.getBoundingClientRect().height, s));
    const buttonAt = () => { const r = button.getBoundingClientRect(); return [r.right - plan().dx + 1, r.bottom]; };
    let lastInput = 0;
    text.addEventListener('input', () => { lastInput = Date.now(); });

    const peckButton = async () => {
      await faceTo(c, -1);
      await rest(c, 150);
      await peck(c, plan(), 2 + Math.floor(rand(0, 3)), () => {
        button.classList.add('pecked');
        setTimeout(() => button.classList.remove('pecked'), 110);
      });
    };

    // Visit the message box: stand on its top edge above a letter of the first
    // line, peck it, and sometimes eat it (it becomes a space). Clicking the
    // crow there makes it hop to another letter of the line and caw; it keeps
    // pecking as long as you keep it busy, and never leaves the line for that.
    let onText = false;
    const waitOrClick = async (ms) => {
      const end = performance.now() + ms;
      while (performance.now() < end && !c.wantsCaw) await sleep(40);
    };
    const visitText = async () => {
      const chars = visibleChars(text);
      if (!chars.length) return peckButton();
      onText = true;
      try {
        const box = () => text.getBoundingClientRect();
        const standAbove = (ch, face) => {
          const p = c.peckPlan(face, ch.y - box().top, BEAK);
          return { plan: p, at: () => { const r = box(); return [r.left + ch.rx - p.dx, r.top + 1]; } };
        };
        let face = Math.random() < 0.5 ? 1 : -1;
        let ch = chars[Math.floor(rand(0, chars.length))];
        let stand = standAbove(ch, face);
        await fly(c, stand.at, { ms: 1100, lift: 40 });
        await faceTo(c, face);
        let rounds = 3 + Math.floor(rand(0, 3));
        while (rounds-- > 0) {
          const now = visibleChars(text);
          if (!now.length) break;
          if (c.wantsCaw) {
            // Shooed: hop to a letter elsewhere on the line, then caw.
            c.wantsCaw = false;
            const far = now.filter((o) => Math.abs(o.rx - ch.rx) > 40);
            const pool = far.length ? far : now;
            ch = pool[Math.floor(rand(0, pool.length))];
            face = Math.random() < 0.5 ? 1 : -1;
            stand = standAbove(ch, face);
            await jumpTo(c, stand.at, 420);
            await faceTo(c, face);
            await caw(c, 'always');
            rounds = Math.max(rounds, 3);
            await waitOrClick(rand(200, 500));
            continue;
          }
          // The letter under the beak may have changed as the visitor typed.
          ch = now.reduce((best, o) => (Math.abs(o.rx - ch.rx) < Math.abs(best.rx - ch.rx) ? o : best));
          stand = standAbove(ch, face);
          c.P.anchor = stand.at;
          const typingNow = Date.now() - lastInput < 1500;
          if (!typingNow && Math.random() < 0.4) {
            await eatLetter(c, text, ch, stand.plan);
          } else {
            await peck(c, stand.plan, 1 + Math.floor(rand(0, 3)));
          }
          await waitOrClick(rand(300, 800));
          if (c.wantsCaw || rounds === 0) continue;
          // Walk along the line to another letter.
          const next = visibleChars(text);
          if (!next.length) break;
          ch = next[Math.floor(rand(0, next.length))];
          face = Math.random() < 0.7 ? face : -face;
          stand = standAbove(ch, face);
          await jumpTo(c, stand.at, 420);
          await faceTo(c, face);
        }
        await waitOrClick(400);
        if (c.wantsCaw) { c.wantsCaw = false; await caw(c, 'always'); }
        await fly(c, buttonAt, { ms: 1100, lift: 30 });
        await faceTo(c, -1);
      } finally {
        onText = false;
      }
    };

    // As soon as a few letters are written, the crow comes to see.
    let lastVisit = 0;
    text.addEventListener('input', () => {
      if (onText || c.next || Date.now() - lastVisit < 6000) return;
      if (visibleChars(text).length < 3) return;
      lastVisit = Date.now();
      c.next = visitText;
    });

    return {
      spot: buttonAt,
      face: -1,
      moves: [
        ...share(commonMoves(c), 0.45),
        [0.3, peckButton],
        [0.25, () => (visibleChars(text).length ? visitText() : peckButton())],
      ],
    };
  }

  // Letters of the message box that are visible on its first lines, with their
  // position (rx: from the box's left edge; x, y: in the viewport).
  function visibleChars(text) {
    const v = text.value;
    if (!v.trim()) return [];
    const cs = getComputedStyle(text);
    const m = document.createElement('div');
    for (const k of ['boxSizing', 'width', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight',
      'letterSpacing', 'wordSpacing', 'textTransform', 'tabSize', 'paddingTop', 'paddingRight',
      'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth',
      'borderLeftWidth']) m.style[k] = cs[k];
    Object.assign(m.style, {
      position: 'absolute', visibility: 'hidden', top: '0', left: '-9999px', margin: '0',
      whiteSpace: 'pre-wrap', overflowWrap: 'break-word', borderStyle: 'solid', overflow: 'hidden',
    });
    const spans = [];
    for (let i = 0; i < Math.min(v.length, 400); i++) {
      const sp = document.createElement('span');
      sp.style.margin = '0';
      sp.textContent = v[i];
      m.appendChild(sp);
      spans.push(sp);
    }
    document.body.appendChild(m);
    const r = text.getBoundingClientRect();
    const lineH = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
    // offsetTop counts from inside the border, so the first line starts at paddingTop.
    const firstLine = parseFloat(cs.paddingTop);
    const out = [];
    spans.forEach((sp, i) => {
      if (!/\S/.test(v[i])) return;
      const top = sp.offsetTop - text.scrollTop;
      const rx = sp.offsetLeft + sp.offsetWidth / 2;
      if (top < firstLine - 1 || top > firstLine + lineH * 0.5) return;
      if (rx < 6 || rx > r.width - 6) return;
      out.push({ i, char: v[i], rx, x: r.left + rx, y: r.top + top + sp.offsetHeight / 2 });
    });
    m.remove();
    return out;
  }

  // Peck a letter out of the message box and swallow it.
  async function eatLetter(c, text, ch, plan) {
    const cs = getComputedStyle(text);
    const P = c.P;
    await to(c, { jaw: 30 }, 160);
    await to(c, { rot: P.face * plan.lean, head: plan.head }, 220, ease.in);
    // Take the letter out of the text (only if it is still the same letter).
    const v = text.value;
    if (v[ch.i] !== ch.char) { await rest(c, 220); return; }
    const focused = document.activeElement === text;
    const a = text.selectionStart, b = text.selectionEnd;
    text.value = v.slice(0, ch.i) + ' ' + v.slice(ch.i + 1);
    if (focused) text.setSelectionRange(a, b);
    await gulp(c, ch.char, ch.x, ch.y, `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`);
  }

  // A letter at (x, y) flies into the open beak and is swallowed with a toss
  // of the head. The crow should already be bent over it with the beak open.
  async function gulp(c, char, x, y, font) {
    const token = document.createElement('div');
    token.className = 'letter-token';
    token.textContent = char;
    token.style.font = font;
    document.body.appendChild(token);
    const L = { x, y, k: 1 };
    const place = () => {
      token.style.transform = `translate(${L.x}px, ${L.y}px) translate(-50%, -50%) scale(${L.k})`;
    };
    place();
    await tween(200, (e) => {
      const h = c.hold();
      L.x = lerp(x, h[0], e); L.y = lerp(y, h[1], e); L.k = lerp(1, 0.7, e); place();
    });
    await Promise.all([
      to(c, { rot: 0, head: -30, jaw: 0 }, 260),
      tween(260, (e) => { const h = c.hold(); L.x = h[0]; L.y = h[1]; L.k = lerp(0.7, 0, e); place(); }),
    ]);
    token.remove();
    await to(c, { head: 0 }, 300);
    await rest(c, 200);
  }

  async function sitePage(c, box) {
    const P = c.P;
    const cornerAt = restOf(box);
    const s = pxPerUnit(box);
    P.s = s;
    const page = pageSetup(c, cornerAt, s);
    const prev = previousPosition();
    const dist = prev ? Math.hypot(prev.x - page.spot()[0], prev.y - page.spot()[1]) : 0;

    c.busy = true;
    if (prev && dist > 20) {
      // Arriving from another page: fly from where it was.
      P.x = prev.x; P.y = prev.y; P.s = prev.s; P.face = prev.face; P.flapping = true;
      root.classList.remove('crow-pending');
      await fly(c, page.spot, { ms: clamp(dist * 2.2, 1200, 2100), lift: 60, endS: s });
    } else {
      P.face = prev ? prev.face : 1; P.anchor = cornerAt;
      root.classList.remove('crow-pending');
      await sleep(700);
      if (!page.corner) await fly(c, page.spot, { ms: 1700, lift: 70 });
    }
    if (page.face) { await sleep(250); await faceTo(c, page.face); }
    await sleep(300);
    if (page.run) { await sleep(600); await page.run(); }
    c.busy = false;
    idleLoop(c, page.moves);
  }

  // --- Wiring -----------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    const el = document.querySelector('.crow');
    if (!el) return;
    const box = el.parentElement; // .crow-center (home) or .crow-corner
    const isHome = box.classList.contains('crow-center');

    if (reduceMotion || typeof requestAnimationFrame !== 'function') {
      el.addEventListener('click', () => { unlockSound(); say(el, 'Caw!'); playSound('always'); });
      root.classList.remove('crow-pending');
      return;
    }

    // Move the crow to a stage spanning the page, so it can be placed in page
    // coordinates (and scroll with the page) or fixed on screen. The stage
    // copies the box's font size, so the crow keeps its size.
    const stage = document.createElement('div');
    stage.className = 'crow-stage';
    document.body.prepend(stage);
    const fitStage = () => {
      stage.style.fontSize = getComputedStyle(box).fontSize;
      stage.style.height = '0';
      stage.style.height = document.documentElement.scrollHeight + 'px';
    };
    fitStage();
    stage.appendChild(el);
    el.classList.add('actor');
    const c = Crow(el);
    const remeasure = () => { fitStage(); c.measure(); };
    remeasure();
    window.addEventListener('resize', remeasure);
    if (window.ResizeObserver) new ResizeObserver(fitStage).observe(document.body);
    actors.push(c);
    rememberOnLeave(c);
    // Click: caw (with sound) right after the current move.
    el.addEventListener('click', () => { unlockSound(); c.wantsCaw = true; });
    requestAnimationFrame(frame);

    const run = isHome ? homePage(c, box) : sitePage(c, box);
    run.catch((err) => {
      // If anything goes wrong, just put the crow back in its place.
      console.error(err);
      el.classList.remove('actor');
      el.style.transform = '';
      el.style.position = '';
      box.appendChild(el);
      root.classList.remove('crow-pending');
    });
  });
})();
