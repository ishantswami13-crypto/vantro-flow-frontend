"use client";

import { useEffect, useRef } from "react";

// A flowing, silk-like light field drawn by a small WebGL shader, in
// Starlane's own palette: ink, slate and champagne. On first paint it
// "unfurls": the folds rise out of the dark over about two seconds. It pauses
// when off screen or the tab is hidden, renders at reduced resolution for
// cost, draws one still frame under reduced motion, and falls back to a CSS
// gradient (the element's own background) where WebGL is unavailable.

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `precision mediump float;
uniform vec2 r; uniform float t; uniform float intro; uniform vec2 m;
// Folds of cloth: a few layered, domain-warped sine waves.
float folds(vec2 q, float time){
  float f = 0.0;
  q += 0.35 * vec2(sin(q.y * 1.3 + time * 0.21), cos(q.x * 1.1 - time * 0.17));
  f += 0.55 * sin(q.x * 1.6 + q.y * 0.9 + time * 0.30);
  f += 0.30 * sin(q.x * 2.9 - q.y * 1.7 - time * 0.22 + 1.7);
  f += 0.18 * sin(q.x * 5.1 + q.y * 3.3 + time * 0.41 + 0.4);
  return f;
}
void main(){
  vec2 uv = gl_FragCoord.xy / r;
  vec2 q = (gl_FragCoord.xy - 0.5 * r) / r.y * 2.2;
  q += m * 0.12;
  float time = t + (1.0 - intro) * -3.0;
  float f = folds(q, time);
  // Approximate the surface normal from the fold height to light it like silk.
  float e = 0.02;
  float fx = folds(q + vec2(e, 0.0), time) - f;
  float fy = folds(q + vec2(0.0, e), time) - f;
  vec3 n = normalize(vec3(-fx / e, -fy / e, 1.6));
  vec3 L = normalize(vec3(-0.45, 0.55, 0.7));
  float diff = clamp(dot(n, L), 0.0, 1.0);
  float spec = pow(clamp(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 7.0);

  // White satin: pearl base, silver and cool blue-grey in the folds, a
  // breath of champagne in the mid-tones, bright white sheen on the crests.
  vec3 pearl = vec3(0.972, 0.965, 0.952);
  vec3 silver = vec3(0.835, 0.845, 0.865);
  vec3 cool = vec3(0.760, 0.800, 0.850);
  vec3 champ = vec3(0.925, 0.860, 0.760);
  float h = smoothstep(-1.0, 1.0, f);
  vec3 col = mix(silver, pearl, diff);
  col = mix(col, cool, (1.0 - diff) * 0.45 * smoothstep(0.1, 0.6, 1.0 - h));
  col = mix(col, champ, 0.18 * smoothstep(0.35, 0.7, h) * (1.0 - smoothstep(0.7, 0.95, h)));
  col += vec3(1.0) * spec * 0.35;
  col = mix(col, vec3(1.0), 0.35 * exp(-dot(uv - vec2(0.5, 0.6), uv - vec2(0.5, 0.6)) * 5.0));
  col = mix(vec3(1.0), col, smoothstep(0.0, 1.0, intro));
  gl_FragColor = vec4(col, 1.0);
}`;

export function Silk({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) { cv.style.display = "none"; return; }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { cv.style.display = "none"; return; }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(prog, "r"), uT = gl.getUniformLocation(prog, "t"), uI = gl.getUniformLocation(prog, "intro"), uM = gl.getUniformLocation(prog, "m");

    const SCALE = 0.5; // render at half resolution; the folds are soft
    const size = () => {
      const w = Math.max(1, Math.round(cv.clientWidth * SCALE)), h = Math.max(1, Math.round(cv.clientHeight * SCALE));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform2f(uR, w, h);
    };

    let mx = 0, my = 0, tx = 0, ty = 0;
    const onMove = (e: PointerEvent) => { tx = (e.clientX / window.innerWidth) * 2 - 1; ty = (e.clientY / window.innerHeight) * 2 - 1; };
    const t0 = performance.now();
    const draw = (now: number) => {
      const s = (now - t0) / 1000;
      const intro = still ? 1 : Math.min(1, s / 2.2);
      mx += (tx - mx) * 0.03; my += (ty - my) * 0.03;
      gl.uniform1f(uT, still ? 4 : s + 4);
      gl.uniform1f(uI, 1 - Math.pow(1 - intro, 3));
      gl.uniform2f(uM, mx, -my);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    size();
    let raf = 0, on = false;
    const loop = (now: number) => { draw(now); if (on) raf = requestAnimationFrame(loop); };
    const start = () => { if (on || still) return; on = true; raf = requestAnimationFrame(loop); };
    const stop = () => { on = false; cancelAnimationFrame(raf); };
    const io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop()));
    io.observe(cv);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    const ro = new ResizeObserver(() => { size(); if (!on) draw(performance.now()); });
    ro.observe(cv);
    window.addEventListener("pointermove", onMove, { passive: true });
    draw(performance.now());
    return () => { stop(); io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pointermove", onMove); };
  }, []);

  return <canvas ref={ref} className={`mo-silk ${className}`} aria-hidden="true" />;
}
