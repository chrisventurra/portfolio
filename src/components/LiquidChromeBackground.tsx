import { useEffect, useRef, useState } from 'react';
import { FRAG, VERT } from '../lib/chromeShader';
import { asset, getTier, useReducedMotion } from '../lib/hooks';
import { site } from '../data/site';

/**
 * Full-screen animated background. Sits in a fixed layer behind every
 * section (z-index -1, pointer-events: none) so it never blocks clicks.
 *
 *  - WebGL2 shader when available (see lib/chromeShader.ts)
 *  - Static image when WebGL is missing, fails, or site.background.mode
 *    is 'image' (set in data/site.ts)
 *  - With prefers-reduced-motion it draws one still frame and stops
 */
export default function LiquidChromeBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(site.background.mode === 'image');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (failed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: false,
      powerPreference: 'low-power',
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      setFailed(true);
      return;
    }

    // ── compile ────────────────────────────────────────────────
    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('Chrome shader failed to compile:', gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram()!;
    if (!vs || !fs) {
      setFailed(true);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setFailed(true);
      return;
    }
    gl.useProgram(prog);

    // One oversized triangle covers the whole screen (cheaper than a quad).
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const U = {
      res: gl.getUniformLocation(prog, 'uRes'),
      time: gl.getUniformLocation(prog, 'uTime'),
      mouse: gl.getUniformLocation(prog, 'uMouse'),
      scroll: gl.getUniformLocation(prog, 'uScroll'),
      bright: gl.getUniformLocation(prog, 'uBright'),
      density: gl.getUniformLocation(prog, 'uDensity'),
      octaves: gl.getUniformLocation(prog, 'uOctaves'),
      style: gl.getUniformLocation(prog, 'uStyle'),
      ptr: gl.getUniformLocation(prog, 'uPtr'),
      ptrVel: gl.getUniformLocation(prog, 'uPtrVel'),
      glass: gl.getUniformLocation(prog, 'uGlass'),
      loop: gl.getUniformLocation(prog, 'uLoop'),
    };
    const IX = site.background.interaction;

    // ── quality ────────────────────────────────────────────────
    // The shader is soft and blurry by nature, so rendering below native
    // resolution is nearly invisible but saves most of the GPU work.
    const tier = getTier();
    // Effective pixel ratio for the background (capped: the lines are
    // spaced widely enough that more pixels add cost, not detail).
    const bgDpr = (dpr: number) => (tier === 'high' ? Math.min(dpr, 1.25) : Math.min(dpr, 1) * 0.75);
    const maxFps = tier === 'high' ? 30 : 24; // slow motion needs no more
    const styleId = { liquid: 0, halftone: 1, lines: 2, fluted: 3 }[site.background.style] ?? 0;
    gl.uniform1i(U.style, styleId);
    // liquid metal looks best smooth (2 octaves); the others like a bit more detail
    gl.uniform1f(U.octaves, styleId === 0 || tier === 'low' ? 2 : 3);

    let pxScale = 1;
    const resize = () => {
      let r = bgDpr(window.devicePixelRatio || 1);
      // Hard cap on pixel count: big monitors would otherwise cost far more
      // GPU time for no visible gain (the lines are soft).
      const budget = tier === 'high' ? 1.1e6 : 0.45e6;
      const px = window.innerWidth * window.innerHeight * r * r;
      if (px > budget) r *= Math.sqrt(budget / px);
      const w = Math.max(1, Math.round(window.innerWidth * r));
      const h = Math.max(1, Math.round(window.innerHeight * r));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(U.res, w, h);
      // Line count scales with the short side, so lines keep the same
      // on-screen spacing (about 8 CSS px) on phones and monitors.
      const shortCss = Math.min(window.innerWidth, window.innerHeight);
      gl.uniform1f(U.density, Math.max(55, Math.min(120, shortCss / 8.5)));
      // Ripple + glass settings, converted from CSS px to canvas px.
      pxScale = w / window.innerWidth;
      const flute = Math.min(w, h) / IX.ridges;
      gl.uniform3f(U.glass, IX.glassDistortion, IX.reflectionIntensity, Math.max(6, flute));
    };
    resize();

    // ── inputs, smoothed so nothing ever jumps ─────────────────
    const target = { mx: 0, my: 0 };
    const cur = { mx: 0, my: 0, scroll: 0, bright: 0 };
    const onMove = (e: PointerEvent) => {
      target.mx = (e.clientX / window.innerWidth) * 2 - 1;
      target.my = -((e.clientY / window.innerHeight) * 2 - 1);
    };

    // ── mouse ──────────────────────────────────────────────────
    // The cursor is followed with a little inertia. The shader uses its
    // position (the liquid bends toward it and brightens) and its velocity
    // (the liquid is dragged along), so the surface flows back on its own
    // once the cursor stops. Presence fades in/out smoothly.
    let clock = 0; // real seconds, advanced only while drawing
    const ptr = { x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0, on: 0, target: 0, fresh: true, gain: 1, lastT: 0 };
    const interactive = IX.enabled && !reduced;
    const feed = (x: number, y: number, gain: number) => {
      ptr.x = x;
      ptr.y = y;
      ptr.gain = gain;
      if (ptr.fresh) {
        ptr.sx = x; // first contact: start here, no sweep from the old spot
        ptr.sy = y;
        ptr.fresh = false;
      }
      ptr.target = 1;
      ptr.lastT = clock;
    };
    const onPtr = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return; // touches handled below
      feed(e.clientX, e.clientY, 1);
    };
    const onLeave = () => {
      ptr.target = 0;
      ptr.fresh = true;
    };
    // Touch: passive listeners only, so scrolling is never blocked. Gentler.
    const onTouchStart = (e: TouchEvent) => {
      ptr.fresh = true;
      const t = e.touches[0];
      if (t) feed(t.clientX, t.clientY, 0.6);
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) feed(t.clientX, t.clientY, 0.6);
    };
    const stepPointer = (dt: number) => {
      clock += dt;
      if (!interactive) return;
      if (ptr.gain < 1 && clock - ptr.lastT > 1.2) ptr.target = 0; // a touch lets go
      const k = IX.smoothing > 0 ? 1 - Math.exp(-dt / IX.smoothing) : 1;
      const px = ptr.sx, py = ptr.sy;
      ptr.sx += (ptr.x - ptr.sx) * k;
      ptr.sy += (ptr.y - ptr.sy) * k;
      // velocity, smoothed, and eased back to zero so the liquid settles
      const kv = 1 - Math.exp(-dt / 0.25);
      ptr.vx += ((ptr.sx - px) / Math.max(dt, 1e-3) - ptr.vx) * kv;
      ptr.vy += ((ptr.sy - py) / Math.max(dt, 1e-3) - ptr.vy) * kv;
      ptr.on += (ptr.target - ptr.on) * (1 - Math.exp(-dt / 0.4));
    };
    if (interactive) {
      window.addEventListener('pointermove', onPtr, { passive: true });
      document.documentElement.addEventListener('mouseleave', onLeave);
      window.addEventListener('touchstart', onTouchStart, { passive: true });
      window.addEventListener('touchmove', onTouchMove, { passive: true });
    }

    // Scroll values are read on scroll events, not every frame, so the
    // render loop never forces a layout.
    const inputs = { scroll: 0, bright: 0 };
    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      inputs.scroll = Math.min(1, window.scrollY / max);
      const contact = document.getElementById('contact');
      if (contact) {
        const vis = 1 - Math.min(1, Math.max(0, contact.getBoundingClientRect().top / window.innerHeight));
        inputs.bright = vis * vis;
      } else inputs.bright = 0;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const readScroll = () => inputs.scroll;
    const readBright = () => inputs.bright;

    // Only animate while the background is actually visible: the hero or
    // the contact section on screen. Behind the darkened sections it holds still.
    let exposed = true;
    const vis = new Map<Element, boolean>();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => vis.set(e.target, e.isIntersecting));
      exposed = [...vis.values()].some(Boolean);
    });
    const watch = () => {
      ['home', 'contact'].forEach((id) => {
        const el = document.getElementById(id);
        if (el && !vis.has(el)) {
          vis.set(el, true);
          io.observe(el);
        }
      });
      // On project pages there is no hero/contact: stay still.
      if (!document.getElementById('home')) exposed = false;
    };
    watch();
    const mo = new MutationObserver(() => {
      vis.forEach((_, el) => { if (!el.isConnected) { vis.delete(el); io.unobserve(el); } });
      watch();
      exposed = document.getElementById('home') ? [...vis.values()].some(Boolean) : false;
    });
    mo.observe(document.getElementById('root') ?? document.body, { childList: true, subtree: false });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('resize', resize);

    // ── render loop ────────────────────────────────────────────
    let raf = 0;
    let last = 0;
    let time = 12; // start mid-animation so the first frame already looks composed
    let visible = !document.hidden;
    const onVis = () => {
      visible = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVis);

    const draw = (dt: number) => {
      const k = 1 - Math.pow(0.04, dt); // frame-rate independent easing
      cur.mx += (target.mx - cur.mx) * k;
      cur.my += (target.my - cur.my) * k;
      cur.scroll += (readScroll() - cur.scroll) * k;
      cur.bright += (readBright() - cur.bright) * k;
      stepPointer(dt);
      // glass style: the shader's 5-unit loop, stretched to loopSeconds of
      // real time (longer = slower, calmer light). Still loops seamlessly.
      const P = site.background.loopSeconds;
      gl.uniform1f(U.loop, ((clock % P) / P) * 5);
      const sens = IX.sensitivity * ptr.gain;
      gl.uniform4f(U.ptr, ptr.sx * pxScale, (window.innerHeight - ptr.sy) * pxScale, ptr.on, IX.radius * pxScale);
      gl.uniform3f(U.ptrVel, ptr.vx * pxScale * sens, -ptr.vy * pxScale * sens, IX.strength * ptr.gain);
      gl.uniform1f(U.time, time);
      gl.uniform2f(U.mouse, cur.mx, cur.my);
      gl.uniform1f(U.scroll, cur.scroll);
      gl.uniform1f(U.bright, cur.bright);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    if (reduced) {
      // One still frame; redraw only when the window size changes.
      cur.scroll = readScroll();
      draw(1);
      const still = () => {
        resize();
        draw(1);
      };
      window.addEventListener('resize', still);
      setReady(true);
      return () => {
        window.removeEventListener('resize', still);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('resize', resize);
        document.removeEventListener('visibilitychange', onVis);
      };
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || !exposed) {
        last = now;
        return;
      }
      const dt = last ? (now - last) / 1000 : 1 / 60;
      if (dt < 1 / maxFps) return; // cap the frame rate
      last = now;
      time += Math.min(dt, 0.1) * 0.35; // slow, continuous movement
      draw(Math.min(dt, 0.1));
    };
    raf = requestAnimationFrame((t) => {
      draw(1);
      setReady(true);
      last = t;
      raf = requestAnimationFrame(loop);
    });

    const onLost = (e: Event) => {
      e.preventDefault();
      setFailed(true);
    };
    canvas.addEventListener('webglcontextlost', onLost);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      mo.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointermove', onPtr);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.deleteProgram(prog);
      gl.deleteBuffer(buf);
    };
  }, [failed, reduced]);

  return (
    <div className="chrome-bg" aria-hidden="true">
      {/* Static image: shown while the shader starts and whenever WebGL is unavailable */}
      <div
        className={`chrome-bg__still ${ready && !failed ? 'is-hidden' : ''}`}
        style={{ backgroundImage: `url(${asset(site.background.image)})` }}
      />
      {!failed && <canvas ref={canvasRef} className={`chrome-bg__canvas ${ready ? 'is-ready' : ''}`} />}
    </div>
  );
}
