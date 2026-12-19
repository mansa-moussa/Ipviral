import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ColorManagement, Group, Mesh, PerspectiveCamera, Points, Scene, ShaderMaterial, SphereGeometry, TubeGeometry, Vector3, WebGLRenderer,
} from "three";
import { COUNTRY_POS, landPositions, onSphere, ORIGINS } from "@/lib/geo";

export type GlobeHandle = { focus: (code: string | null) => void; dispose: () => void };
type Options = { canvas: HTMLCanvasElement; codes: string[]; still: boolean; onFrame: (project: (code: string) => { x: number; y: number; front: number } | null) => void };

// Nos shaders écrivent directement les couleurs de la marque à l'écran, sans conversion.
ColorManagement.enabled = false;
const BLUE = new Color("#0a55ff"), SKY = new Color("#6fd6ff"), NIGHT = new Color("#0a1330");
const RAD = Math.PI / 180;
/** Vue de départ : l'Atlantique, pour voir l'Afrique, l'Europe et l'Amérique ensemble. */
const HOME = { yaw: 8 * RAD, pitch: 24 * RAD };

const NOISELESS_FRAGMENT = /* glsl */ `
  uniform vec3 uColor; uniform float uAlpha; varying float vGlow; varying float vFace;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(mix(uColor, vec3(1.0), vGlow * 0.75), uAlpha * smoothstep(0.5, 0.36, d) * smoothstep(0.0, 0.35, vFace));
  }`;

/**
 * Globe de la marque : sphère bleu nuit au bord bleu vif, terres en points, arcs lumineux partant de villes africaines
 * vers les pays vendus. Le rendu s'arrête quand le globe sort de l'écran ou que l'onglet est caché.
 */
export function createGlobe({ canvas, codes, still, onFrame }: Options): GlobeHandle {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.z = 4.65;
  const globe = new Group();
  scene.add(globe);

  // Sphère : dégradé bleu nuit, bord éclairé. Elle cache les points du côté opposé.
  const ball = new Mesh(
    new SphereGeometry(0.992, 64, 48),
    new ShaderMaterial({
      uniforms: { uNight: { value: NIGHT }, uBlue: { value: BLUE }, uSky: { value: SKY } },
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 p = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix*p; }`,
      fragmentShader: `uniform vec3 uNight; uniform vec3 uBlue; uniform vec3 uSky; varying vec3 vN; varying vec3 vV;
        void main(){ float f = pow(1.0 - max(dot(vN,vV),0.0), 2.6); float l = max(dot(vN, normalize(vec3(-0.55,0.7,0.6))),0.0);
        vec3 c = mix(uNight, uBlue, 0.16 + 0.26*pow(l,1.6)); c = mix(c, uBlue, f*0.85); c = mix(c, uSky, pow(f,3.0)*0.7); gl_FragColor = vec4(c,1.0); }`,
    }),
  );
  globe.add(ball);

  // Halo autour de la sphère.
  const halo = new Mesh(
    new SphereGeometry(1.16, 48, 32),
    new ShaderMaterial({
      transparent: true, depthWrite: false, side: 1,
      uniforms: { uBlue: { value: BLUE } },
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 p = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix*p; }`,
      fragmentShader: `uniform vec3 uBlue; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(max(dot(-vN,vV),0.0), 3.2); gl_FragColor = vec4(uBlue, f*0.55); }`,
    }),
  );
  scene.add(halo);

  const focusDir = new Vector3(0, 0, 0);
  const dots = (positions: Float32Array, size: number, color: Color, alpha: number) => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(positions, 3));
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uColor: { value: color }, uAlpha: { value: alpha }, uSize: { value: size }, uFocus: { value: focusDir }, uTime: { value: 0 }, uPulse: { value: 0 } },
      vertexShader: `uniform float uSize; uniform vec3 uFocus; uniform float uTime; uniform float uPulse; varying float vGlow; varying float vFace;
        void main(){ vec4 p = modelViewMatrix*vec4(position,1.0); vec3 n = normalize(normalMatrix*normalize(position)); vFace = dot(n, normalize(-p.xyz));
        float d = length(uFocus) > 0.5 ? distance(normalize(position), uFocus) : 9.0;
        float wave = 1.0 - smoothstep(0.0, 0.05, abs(d - fract(uTime*0.45)*0.55));
        vGlow = max(1.0 - smoothstep(0.03, 0.11, d), wave*(1.0 - smoothstep(0.1,0.5,d))*0.8);
        gl_PointSize = uSize*(1.0 + vGlow*0.7 + uPulse*0.25*sin(uTime*2.0 + position.x*9.0))/-p.z; gl_Position = projectionMatrix*p; }`,
      fragmentShader: NOISELESS_FRAGMENT,
    });
    const mesh = new Points(g, m);
    globe.add(mesh);
    return m;
  };
  const land = dots(landPositions(), 1, new Color("#4b86ff"), 0.95);
  const pins = dots(new Float32Array(codes.flatMap((c) => onSphere(...COUNTRY_POS[c], 1.006))), 1, SKY, 1);
  pins.uniforms.uPulse.value = 1;

  // Arcs : un tube très fin, un éclat qui voyage du départ vers l'arrivée.
  const arcs = new Group();
  globe.add(arcs);
  const arc = (from: [number, number], to: [number, number], shift: number) => {
    const a = new Vector3(...onSphere(...from)), b = new Vector3(...onSphere(...to));
    const angle = a.angleTo(b);
    const pts = Array.from({ length: 33 }, (_, i) => {
      const t = i / 32;
      const s = Math.sin(angle);
      const v = a.clone().multiplyScalar(Math.sin((1 - t) * angle) / s).add(b.clone().multiplyScalar(Math.sin(t * angle) / s));
      return v.multiplyScalar(1.004 + Math.sin(Math.PI * t) * Math.min(0.27, angle * 0.2));
    });
    const mesh = new Mesh(
      new TubeGeometry(new CatmullRomCurve3(pts), 56, 0.0036, 5),
      new ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uTime: { value: 0 }, uShift: { value: shift }, uBlue: { value: new Color("#3d86ff") }, uSky: { value: new Color("#c9f1ff") } },
        vertexShader: `varying float vT; void main(){ vT = uv.x; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `uniform float uTime; uniform float uShift; uniform vec3 uBlue; uniform vec3 uSky; varying float vT;
          void main(){ float h = fract(uTime*0.22 + uShift)*1.5; float tail = smoothstep(h-0.42, h, vT)*step(vT, h); gl_FragColor = vec4(mix(uBlue, uSky, tail), 0.22 + tail*0.78); }`,
      }),
    );
    arcs.add(mesh);
  };
  const clearArcs = () => {
    for (const m of [...arcs.children] as Mesh[]) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); arcs.remove(m); }
  };
  const drawArcs = (code: string | null) => {
    clearArcs();
    if (code) return ORIGINS.forEach((o, i) => arc(o, COUNTRY_POS[code], i * 0.17));
    ["US", "GB", "DE", "FR", "ES", "CA", "BR", "JP", "AU", "SE", "IT"].filter((c) => codes.includes(c)).forEach((c, i) => arc(ORIGINS[i % ORIGINS.length], COUNTRY_POS[c], i * 0.31));
  };

  let yaw = HOME.yaw, pitch = HOME.pitch, spin = 0;
  let target: { yaw: number; pitch: number } | null = null;
  let dragging: { x: number; y: number } | null = null;
  let width = 0, height = 0, visible = true, raf = 0, last = performance.now(), time = 0;
  const v = new Vector3();

  const project = (code: string) => {
    const pos = COUNTRY_POS[code];
    if (!pos) return null;
    v.set(...onSphere(...pos, 1.01)).applyMatrix4(globe.matrixWorld);
    // Un point est visible si l'angle avec la caméra est inférieur à l'horizon de la sphère.
    const front = v.dot(camera.position) / camera.position.z - 1 / camera.position.z;
    v.project(camera);
    return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height, front };
  };

  const render = () => {
    globe.rotation.set(pitch, yaw, 0);
    globe.updateMatrixWorld();
    for (const m of [land, pins]) m.uniforms.uTime.value = time;
    for (const m of arcs.children as Mesh[]) (m.material as ShaderMaterial).uniforms.uTime.value = time;
    renderer.render(scene, camera);
    onFrame(project);
  };
  const loop = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    if (!dragging) {
      if (target) {
        const k = 1 - Math.exp(-dt * 3.2);
        yaw += (target.yaw - yaw) * k;
        pitch += (target.pitch - pitch) * k;
      } else {
        yaw += (0.07 + spin) * dt;
        pitch += (HOME.pitch - pitch) * (1 - Math.exp(-dt * 0.6));
        spin *= Math.exp(-dt * 2.2);
      }
    }
    render();
    start();
  };
  const start = () => { if (!raf && visible && !document.hidden && !still) raf = requestAnimationFrame(loop); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };

  const resize = () => {
    width = canvas.clientWidth; height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    land.uniforms.uSize.value = height * dpr * 0.0335;
    pins.uniforms.uSize.value = height * dpr * 0.058;
    render();
  };

  const down = (e: PointerEvent) => { dragging = { x: e.clientX, y: e.clientY }; target = null; spin = 0; canvas.setPointerCapture(e.pointerId); };
  const drag = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragging.x, dy = e.clientY - dragging.y;
    dragging = { x: e.clientX, y: e.clientY };
    yaw += dx * 0.006;
    pitch = Math.max(-1, Math.min(1.1, pitch + dy * 0.004));
    spin = dx * 0.25;
    if (still) render();
  };
  const up = () => { dragging = null; };
  const onVisibility = () => { if (document.hidden) stop(); else { last = performance.now(); start(); } };
  const onLost = (e: Event) => { e.preventDefault(); stop(); };

  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", drag);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("webglcontextlost", onLost);
  document.addEventListener("visibilitychange", onVisibility);
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { last = performance.now(); start(); } else stop(); });
  io.observe(canvas);

  drawArcs(null);
  resize();
  start();

  return {
    focus(code) {
      const pos = code ? COUNTRY_POS[code] : undefined;
      drawArcs(pos ? code : null);
      if (!pos) { target = null; focusDir.set(0, 0, 0); if (still) render(); return; }
      focusDir.set(...onSphere(...pos));
      // Chemin le plus court vers la longitude visée. Le pays est légèrement décalé vers le haut pour garder l'Afrique en vue.
      const wanted = -pos[1] * RAD;
      const turn = Math.atan2(Math.sin(wanted - yaw), Math.cos(wanted - yaw));
      target = { yaw: yaw + turn, pitch: (pos[0] - Math.sign(pos[0]) * 12) * RAD };
      if (still) { yaw = target.yaw; pitch = target.pitch; render(); }
    },
    dispose() {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", drag);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("webglcontextlost", onLost);
      clearArcs();
      globe.traverse((o) => { if (o instanceof Mesh || o instanceof Points) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); } });
      halo.geometry.dispose();
      (halo.material as ShaderMaterial).dispose();
      renderer.dispose();
    },
  };
}
