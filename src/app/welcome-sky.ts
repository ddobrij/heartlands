// The living part of the welcome screen: a dragon circling the castle before the moon, flags waving on its towers, and sparks rising past the heroes.
// Also moves the scene a little after the mouse. Still for people who prefer less motion.

type V3 = [number, number, number];

/** Where the top of the castle stands in public/welcome/castle-night-2.webp (parts of its width and height). */
const CASTLE = { x: 0.508, y: 0.25 };

/** Flagpoles of the same picture: [x, y of the top, size of the flag], in pixels of a picture 2560 wide. The picture has bare poles, the cloth is drawn here. The other poles stay bare: on a wide screen their flags would touch the heroes' heads. */
const FLAGS: [number, number, number][] = [
  [1055, 574, 6.4],
  [1155, 396, 6.4],
  [1365, 386, 6],
  [1454, 257, 6.6],
  [1533, 346, 5.9],
  [2415, 510, 7],
];
const PICTURE = 2560;

const DRAGON = "#08090d";
const LAP = 34; // seconds for one circle around the castle

export function startSky(root: HTMLElement, valley: HTMLElement, far: HTMLCanvasElement, near: HTMLCanvasElement): () => void {
  const sky = far.getContext("2d");
  const air = near.getContext("2d");
  if (!sky || !air) return () => {};
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let w = 0;
  let h = 0;
  let frame = 0;
  let last = 0;
  let time = 4;
  let age = 0; // seconds on the screen
  const aim = { x: 0, y: 0 };
  const now = { x: 0, y: 0 };

  const sparks = Array.from({ length: 70 }, () => ({
    x: Math.random(),
    y: Math.random(),
    size: 0.5 + Math.random() ** 3 * 2.4,
    speed: 0.025 + Math.random() * 0.06,
    phase: Math.random() * 7,
  }));

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    w = far.clientWidth;
    h = far.clientHeight;
    for (const c of [far, near]) {
      c.width = Math.round(w * ratio);
      c.height = Math.round(h * ratio);
    }
    sky!.setTransform(ratio, 0, 0, ratio, 0, 0);
    air!.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (calm.matches) draw(0);
  }

  /** Swallow-tailed pennants in the wind: the wave runs from the pole to the tail, gusts make it stronger. */
  function flags(t: number) {
    const g = sky!;
    // Not before the picture itself has come out of the dark.
    const shown = calm.matches ? 1 : Math.min(1, Math.max(0, (age - 0.8) / 0.7));
    if (!shown) return;
    const scale = valley.offsetWidth / PICTURE;
    // The picture moves after the mouse (.valley in welcome.module.css), the flags move with it.
    const left = valley.offsetLeft - now.x * 5;
    const top = valley.offsetTop - now.y * 3;
    const N = 16;
    g.globalAlpha = shown;
    FLAGS.forEach(([fx, fy, size], n) => {
      const u = size * scale;
      const wind = 0.72 + 0.28 * Math.sin(t * 0.8 - fx * 0.004) * Math.sin(t * 0.37 + n);
      const pace = t * (6.2 + (n % 3) * 0.5) + n * 2.1;
      let x = left + fx * scale;
      const y0 = top + fy * scale + u * 0.15;
      // The upper and the lower edge, from the pole to the tail.
      const edge: { x: number; y: number; half: number; slope: number }[] = [];
      for (let i = 0; i <= N; i++) {
        const k = i / N;
        const wave = k * 7.2 - pace;
        const slope = Math.cos(wave) * Math.min(1, k * 2.5) * wind;
        const half = u * (1.05 - 0.5 * k);
        const y = y0 + u * 1.05 + Math.sin(wave) * u * 0.55 * k ** 0.7 * wind + (1 - wind) * k * k * u * 3.4;
        edge.push({ x, y, half, slope });
        x += ((u * 6.6) / N) * (1 - 0.22 * Math.abs(slope)) * (0.82 + 0.18 * wind);
      }
      for (let i = 0; i < N; i++) {
        const a = edge[i];
        const b = edge[i + 1];
        const light = 1 + a.slope * 0.36;
        // A gold band by the pole, then dark red.
        const [cr, cg, cb] = i === 1 || i === 2 ? [112, 90, 62] : [92, 34, 34];
        g.fillStyle = `rgb(${cr * light}, ${cg * light}, ${cb * light})`;
        const over = i < N - 1 ? 0.5 : 0; // no seams between the strips
        const cut = (q: number) => Math.max(0, (q / N - 0.68) / 0.32); // the notch of the tail
        for (const side of [-1, 1]) {
          g.beginPath();
          g.moveTo(a.x, a.y + side * a.half);
          g.lineTo(b.x + over, b.y + side * b.half);
          g.lineTo(b.x + over, b.y + side * b.half * cut(i + 1) * 0.98 - side * 0.2);
          g.lineTo(a.x, a.y + side * a.half * cut(i) * 0.98 - side * 0.2);
          g.closePath();
          g.fill();
        }
      }
    });
    g.globalAlpha = 1;
  }

  function dragon(t: number) {
    const g = sky!;
    const cx = valley.offsetLeft + CASTLE.x * valley.offsetWidth;
    const cy = valley.offsetTop + CASTLE.y * valley.offsetHeight;
    const f = Math.min(w * 1.15, h * 1.15);

    const a = (t / LAP) * Math.PI * 2;
    const at: V3 = [Math.cos(a) * 3.7, 0.5 + Math.sin(a * 2 + 1) * 0.16, 10 - Math.sin(a) * 3.6];
    // Heading along the circle, leaning into the turn.
    const hx = -Math.sin(a);
    const hz = -Math.cos(a);
    const lean = 0.42;
    const size = 0.62;
    const p = (x: number, y: number, z: number): [number, number] => {
      const y1 = y * Math.cos(lean) - z * Math.sin(lean);
      const z1 = y * Math.sin(lean) + z * Math.cos(lean);
      const X = at[0] + size * (x * hx - z1 * hz);
      const Y = at[1] + size * y1;
      const Z = at[2] + size * (x * hz + z1 * hx);
      return [cx + (X / Z) * f, cy - (Y / Z) * f];
    };
    const unit = (size / at[2]) * f; // one body unit in pixels here

    // Beats its wings for a while, then glides.
    const effort = 0.35 + 0.65 * Math.max(0, Math.sin(t * 0.55)) ** 0.5;
    const beat = t * 4.6;
    const up = 0.16 + Math.sin(beat) * 0.62 * effort;
    const tip = 0.02 + Math.sin(beat - 0.9) * 0.85 * effort;
    const bob = -Math.sin(beat) * 0.06 * effort;

    g.fillStyle = DRAGON;
    g.strokeStyle = DRAGON;
    g.lineJoin = "round";
    g.lineCap = "round";
    g.globalAlpha = Math.min(1, 1.25 - (at[2] - 6) * 0.055); // paler in the far haze

    for (const side of [-1, 1]) {
      const joint = (x: number, len: number, angle: number, from: V3 = [0.22, 0.06, 0.1]): V3 => [
        from[0] + x,
        from[1] + Math.sin(angle) * len,
        from[2] + Math.cos(angle) * len,
      ];
      const shoulder: V3 = [0.22, 0.06 + bob, 0.1];
      const wrist = joint(0.26, 0.95, up + 0.18, shoulder);
      const f1 = joint(-0.42, 1.55, tip, wrist);
      const f2 = joint(-1.05, 1.0, tip * 0.8 - 0.08, wrist);
      const f3 = joint(-1.2, 0.3, tip * 0.5 - 0.15, wrist);
      const root3: V3 = [-0.62, bob, 0.05];
      const q = (v: V3) => p(v[0], v[1], v[2] * side);
      // The hem of the wing sags in between the fingers.
      const sag = (m: V3, n: V3, k: number): V3 => [
        ((m[0] + n[0]) / 2) * (1 - k) + wrist[0] * k,
        ((m[1] + n[1]) / 2) * (1 - k) + wrist[1] * k,
        ((m[2] + n[2]) / 2) * (1 - k) + wrist[2] * k,
      ];
      g.beginPath();
      g.moveTo(...q(shoulder));
      g.lineTo(...q(wrist));
      g.quadraticCurveTo(...q([wrist[0] + 0.02, (wrist[1] + f1[1]) / 2 + 0.06, (wrist[2] + f1[2]) / 2]), ...q(f1));
      g.quadraticCurveTo(...q(sag(f1, f2, 0.42)), ...q(f2));
      g.quadraticCurveTo(...q(sag(f2, f3, 0.4)), ...q(f3));
      g.quadraticCurveTo(...q(sag(f3, root3, 0.28)), ...q(root3));
      g.closePath();
      g.fill();
      // The arm, and the claw on its bend.
      g.lineWidth = unit * 0.055;
      g.beginPath();
      g.moveTo(...q(shoulder));
      g.lineTo(...q(wrist));
      g.lineTo(...q([wrist[0] + 0.12, wrist[1] + 0.05, wrist[2]]));
      g.stroke();
    }

    // Neck, body and tail: one line of changing thickness.
    const N = 34;
    let before: [number, number] | null = null;
    for (let i = 0; i <= N; i++) {
      const k = i / N;
      const x = 1.12 - k * 3.0;
      const neck = Math.max(0, x - 0.25);
      const tail = Math.max(0, -x - 0.5);
      const y = bob + neck * neck * 0.24 + Math.sin(tail * 2.6 - t * 2.2) * tail * 0.13;
      const z = Math.sin(tail * 2.1 - t * 1.6) * tail * 0.12;
      const fat = x > 0.25 ? 0.075 + 0.09 * Math.exp(-neck * 4) : x > -0.55 ? 0.165 - Math.abs(x + 0.02) * 0.06 : 0.125 * (1 - tail / 1.45) + 0.01;
      const at2 = p(x, y, z);
      if (before) {
        g.lineWidth = Math.max(0.8, unit * fat * 1.5);
        g.beginPath();
        g.moveTo(...before);
        g.lineTo(...at2);
        g.stroke();
      }
      before = at2;
    }
    // Head: jaws and horns.
    const hy = bob + 0.2;
    g.beginPath();
    g.moveTo(...p(1.0, hy + 0.1, 0));
    g.lineTo(...p(1.2, hy + 0.09, 0));
    g.lineTo(...p(1.52, hy - 0.05, 0));
    g.lineTo(...p(1.24, hy - 0.05, 0));
    g.lineTo(...p(1.42, hy - 0.13, 0));
    g.lineTo(...p(1.02, hy - 0.1, 0));
    g.closePath();
    g.fill();
    g.lineWidth = unit * 0.035;
    for (const z of [-0.07, 0.07]) {
      g.beginPath();
      g.moveTo(...p(1.12, hy + 0.06, z));
      g.quadraticCurveTo(...p(0.95, hy + 0.16, z * 1.6), ...p(0.76, hy + 0.2, z * 2));
      g.stroke();
    }
    // The blade at the end of the tail.
    const te = 1.38;
    const ty = bob + Math.sin(te * 2.6 - t * 2.2) * te * 0.13;
    g.beginPath();
    const tz = Math.sin(te * 2.1 - t * 1.6) * te * 0.12;
    g.moveTo(...p(-1.8, ty, tz));
    g.lineTo(...p(-2.02, ty + 0.06, tz + 0.12));
    g.lineTo(...p(-2.26, ty, tz));
    g.lineTo(...p(-2.02, ty - 0.06, tz - 0.12));
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
  }

  function embers(t: number, dt: number) {
    const g = air!;
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = "lighter";
    const count = w < 640 ? 26 : 46;
    for (let i = 0; i < count; i++) {
      const e = sparks[i];
      e.y -= e.speed * dt * (0.6 + e.size * 0.3);
      e.x += Math.sin(t * 0.7 + e.phase) * 0.012 * dt + 0.006 * dt;
      if (e.y < -0.03) {
        e.y = 1.03;
        e.x = Math.random();
      }
      const glow = (0.55 + 0.45 * Math.sin(t * 3.1 + e.phase * 3)) * Math.min(1, Math.max(0, e.y - 0.12) * 2.2);
      const x = e.x * w + now.x * e.size * 9;
      const y = e.y * h;
      g.fillStyle = `rgba(255, 120, 40, ${0.1 * glow})`;
      g.beginPath();
      g.arc(x, y, e.size * 3.6, 0, 7);
      g.fill();
      g.fillStyle = `rgba(255, 190, 110, ${0.9 * glow})`;
      g.beginPath();
      g.arc(x, y, e.size * 0.8, 0, 7);
      g.fill();
    }
  }

  function draw(dt: number) {
    sky!.clearRect(0, 0, w, h);
    flags(time);
    dragon(time);
    embers(time, dt);
  }

  function tick(ms: number) {
    const dt = last ? Math.min(0.05, (ms - last) / 1000) : 0;
    if (last) age += (ms - last) / 1000;
    last = ms;
    time += dt;
    now.x += (aim.x - now.x) * Math.min(1, dt * 3);
    now.y += (aim.y - now.y) * Math.min(1, dt * 3);
    root.style.setProperty("--mx", now.x.toFixed(4));
    root.style.setProperty("--my", now.y.toFixed(4));
    draw(dt);
    frame = requestAnimationFrame(tick);
  }

  function onMove(e: PointerEvent) {
    if (e.pointerType !== "mouse") return;
    aim.x = (e.clientX / window.innerWidth) * 2 - 1;
    aim.y = (e.clientY / window.innerHeight) * 2 - 1;
  }

  function restart() {
    cancelAnimationFrame(frame);
    last = 0;
    if (calm.matches) {
      root.style.setProperty("--mx", "0");
      root.style.setProperty("--my", "0");
      draw(0);
    } else frame = requestAnimationFrame(tick);
  }

  const size = new ResizeObserver(resize);
  size.observe(far);
  resize();
  restart();
  window.addEventListener("pointermove", onMove, { passive: true });
  calm.addEventListener("change", restart);
  return () => {
    cancelAnimationFrame(frame);
    size.disconnect();
    window.removeEventListener("pointermove", onMove);
    calm.removeEventListener("change", restart);
  };
}
