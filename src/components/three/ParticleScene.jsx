import { Component, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, Plane, Raycaster, Vector2, Vector3 } from 'three'
import { sampleShape, scatterCloud } from './shapes'
import { seededRandom } from './particleUtils'
import './ParticleScene.css'

const COUNT = 12000
const MORPH_SECONDS = 2.4
const KINDS = ['about', 'education', 'experience', 'projects']

// Preferred size, facing, and horizontal radius (the widest reach from the axis it spins on).
// Shapes with a front, like the laptop, sway around their pose instead of turning all the way round.
const LAYOUT = {
  about: { scale: .62, radius: 3.82, rot: [.42, -.62, 0] },
  education: { scale: .92, radius: 1.55, rot: [.04, -.3, 0] },
  experience: { scale: .7, radius: 2.95, rot: [.3, -.42, 0], sway: .3 },
  projects: { scale: .7, radius: 2.77, rot: [.08, -.62, 0] },
}

const vertexShader = /* glsl */`
  attribute vec3 aFrom;
  attribute vec3 aColor;
  attribute vec3 aColorFrom;
  attribute float aOrder;
  attribute float aSize;
  attribute float aSeed;
  attribute float aDust;
  uniform float uTime, uMorph, uMotion, uSize, uPixelRatio, uPointerForce, uBurst;
  uniform vec3 uPointer, uBurstAt;
  varying vec3 vColor;
  float easeInOut(float t) { return t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.; }
  void main() {
    float t = clamp((uMorph - aSeed * .4) / .6, 0., 1.);
    float e = easeInOut(t);
    vec3 p = mix(aFrom, position, e);
    // Mid-flight particles loop outward before settling, so morphs read as a swarm.
    float flight = sin(e * 3.14159);
    p += vec3(sin(aSeed * 91. + uTime * .7), cos(aSeed * 57. + uTime * .6), sin(aSeed * 23. + uTime * .5)) * flight * (.9 + aSeed) * uMotion;
    p += vec3(sin(uTime * .6 + aSeed * 40.), cos(uTime * .5 + aSeed * 33.), sin(uTime * .4 + aSeed * 21.)) * mix(.005, .06, aDust) * uMotion;
    vec3 d = p - uPointer;
    float near = smoothstep(1.15, 0., length(d)) * uPointerForce;
    p += normalize(d + 1e-4) * near * near * .55;
    vec3 b = p - uBurstAt;
    p += normalize(b + 1e-4) * uBurst * (.5 + aSeed) * smoothstep(5., 0., length(b)) * 1.6;
    float pulse = smoothstep(.962, 1., fract(aOrder * .5 - uTime * .11)) * (1. - aDust) * step(0., aOrder) * uMotion;
    vec3 color = mix(aColorFrom, aColor, e);
    vColor = color * (1. + pulse * 1.6 + near * 1.4) + vec3(.95, .78, .45) * (pulse * .45 + near * .25);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uSize * uPixelRatio * (1. + pulse * .9 + near * .7) / -mv.z;
  }`

const fragmentShader = /* glsl */`
  uniform float uOpacity;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - .5);
    if (d > .5) discard;
    float a = pow(smoothstep(.5, 0., d), 1.5);
    gl_FragColor = vec4(vColor, a * uOpacity);
  }`

// Scratch objects reused every frame (there is only ever one scene).
const tmp = { ray: new Raycaster(), plane: new Plane(new Vector3(0, 0, 1), 0), hit: new Vector3(), ndc: new Vector2(), center: new Vector3() }

const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

function useShapes() {
  return useMemo(() => Object.fromEntries(KINDS.map(kind => [kind, sampleShape(kind, COUNT)])), [])
}

function placement(kind, viewport, size) {
  const { width: w, height: h } = viewport
  const base = LAYOUT[kind]
  if (size.width <= 700) return { x: 0, y: -h * .06, scale: base.scale * Math.min(1, w / 5), opacity: .15 }
  if (size.width <= 1100) return { x: w * .26, y: 0, scale: base.scale * .9, opacity: .18 }
  // Desktop: centre the sculpture in the space right of the reading column.
  // These sizes mirror --nav-width, --content-width, --column-gap and --nav-left in App.css.
  const clamp = (min, value, max) => Math.min(max, Math.max(min, value))
  const content = clamp(560, size.width * .445, 720), gap = clamp(28, size.width * .034, 64)
  const contentRight = Math.max(24, size.width / 2 - content / 2 - gap - 310) + 310 + gap + content
  const band = Math.min(size.width - contentRight, 760)
  const toWorld = w / size.width
  // .38 of the band per side leaves room for perspective, so no angle touches the text or window edge.
  const scale = Math.min(base.scale * Math.min(1, h / 6.6) * 1.05, band * toWorld * .38 / base.radius)
  return { x: (contentRight + band / 2 - size.width / 2) * toWorld, y: -h * .01, scale, opacity: 1 }
}

function MorphCloud({ kind, pointerRef, interactionRef, reducedMotion, ready }) {
  const shapes = useShapes()
  const group = useRef()
  const material = useRef()
  const geometry = useRef()
  const morph = useRef(0)
  const shown = useRef(null)
  const spin = useRef({ y: 0, x: 0, vy: 0, vx: 0, auto: 0 })
  const { viewport, size, camera, gl } = useThree()

  const attributes = useMemo(() => {
    const random = seededRandom(11)
    const seed = new Float32Array(COUNT).map(() => random())
    const start = scatterCloud(COUNT, 6)
    const dim = new Float32Array(COUNT * 3)
    for (let i = 0; i < COUNT; i++) dim.set([.08, .1, .14], i * 3)
    // Created once: rebuilding these on re-render would reset the cloud mid-morph.
    return {
      seed, position: new Float32Array(start), from: start,
      color: new Float32Array(dim), colorFrom: dim, order: new Float32Array(COUNT),
      size: new Float32Array(COUNT).fill(.8), dust: new Float32Array(COUNT).fill(1),
    }
  }, [])

  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uMorph: { value: 0 }, uMotion: { value: reducedMotion ? 0 : 1 },
    uSize: { value: 28 }, uPixelRatio: { value: 1 }, uOpacity: { value: 0 },
    uPointer: { value: new Vector3(99, 99, 99) }, uPointerForce: { value: 0 },
    uBurst: { value: 0 }, uBurstAt: { value: new Vector3() },
  }), [reducedMotion])

  // Retarget the cloud: snapshot where every particle is now, then fly to the new shape.
  useEffect(() => {
    const g = geometry.current
    if (!g || !ready) return
    const target = shapes[kind]
    const from = g.attributes.aFrom.array, colorFrom = g.attributes.aColorFrom.array
    const to = g.attributes.position.array, colorTo = g.attributes.aColor.array
    const m = morph.current, seed = attributes.seed
    for (let i = 0; i < COUNT; i++) {
      const e = shown.current ? ease(Math.min(1, Math.max(0, (m - seed[i] * .4) / .6))) : 0
      for (let k = 0; k < 3; k++) {
        const j = i * 3 + k
        from[j] = from[j] + (to[j] - from[j]) * e
        colorFrom[j] = colorFrom[j] + (colorTo[j] - colorFrom[j]) * e
      }
    }
    to.set(target.positions); colorTo.set(target.colors)
    g.attributes.aOrder.array.set(target.order)
    g.attributes.aSize.array.set(target.sizes)
    g.attributes.aDust.array.set(target.dust)
    for (const name of ['position', 'aFrom', 'aColor', 'aColorFrom', 'aOrder', 'aSize', 'aDust']) g.attributes[name].needsUpdate = true
    morph.current = reducedMotion ? 1 : 0
    shown.current = kind
  }, [kind, ready, shapes, attributes, reducedMotion])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, .05)
    const u = material.current?.uniforms
    if (!u || !group.current) return
    const k = 1 - Math.exp(-dt * 3.2)
    // Real time (not the clamped dt), so a slow device still finishes the morph on schedule.
    if (ready && morph.current < 1) morph.current = Math.min(1, morph.current + Math.min(delta, .25) / MORPH_SECONDS)
    u.uMorph.value = morph.current
    u.uTime.value = clock.elapsedTime
    u.uPixelRatio.value = gl.getPixelRatio()
    const place = placement(kind, viewport, size)
    const g = group.current
    g.position.x += (place.x - g.position.x) * k
    g.position.y += (place.y - g.position.y) * k
    const s = g.scale.x + (place.scale - g.scale.x) * k
    g.scale.setScalar(s)
    u.uOpacity.value += ((ready ? place.opacity : 0) - u.uOpacity.value) * (1 - Math.exp(-dt * 1.6))

    // Rotation: base pose + drag (with inertia) + gentle cursor tilt + idle turn.
    const sp = spin.current, act = interactionRef.current
    if (act.dragging) { sp.vy = act.dx * .006; sp.vx = act.dy * .004; act.dx = 0; act.dy = 0 }
    else { sp.vy *= Math.exp(-dt * 2.2); sp.vx *= Math.exp(-dt * 2.2) }
    sp.y += sp.vy; sp.x = Math.max(-.6, Math.min(.6, sp.x + sp.vx))
    if (!act.dragging) sp.x *= Math.exp(-dt * .8)
    const hoverBoost = act.hover ? .32 : .06
    if (!reducedMotion) sp.auto += hoverBoost * dt
    const { rot: base, sway } = LAYOUT[kind]
    if (sway && !act.dragging) sp.y *= Math.exp(-dt * .6)
    const idle = sway ? Math.sin(sp.auto * 3) * sway : sp.auto
    const tiltX = pointerRef.current.active ? pointerRef.current.y * -.12 : 0
    const tiltY = pointerRef.current.active ? pointerRef.current.x * .18 : 0
    g.rotation.x += (base[0] + sp.x + tiltX - g.rotation.x) * k
    // Take the short way round, so changing section never unwinds earlier turns.
    const turn = base[1] + sp.y + idle + tiltY - g.rotation.y
    g.rotation.y += (turn - Math.round(turn / (Math.PI * 2)) * Math.PI * 2) * k

    // Cursor in the sculpture's local space, so particles part around it.
    tmp.ndc.set(pointerRef.current.x, pointerRef.current.y)
    tmp.ray.setFromCamera(tmp.ndc, camera)
    g.getWorldPosition(tmp.center)
    tmp.plane.constant = -tmp.center.z
    const hit = tmp.ray.ray.intersectPlane(tmp.plane, tmp.hit)
    if (hit) u.uPointer.value.copy(g.worldToLocal(hit))
    u.uPointerForce.value += ((pointerRef.current.active ? 1 : 0) - u.uPointerForce.value) * (1 - Math.exp(-dt * 4))
    const local = u.uPointer.value
    act.hover = pointerRef.current.active && Math.hypot(local.x, local.y) < 2.6
    const flag = act.hover ? 'hover' : ''
    if (document.documentElement.dataset.sculpture !== flag) document.documentElement.dataset.sculpture = flag

    if (act.burst) { u.uBurstAt.value.copy(local); u.uBurst.value = reducedMotion ? .25 : 1; act.burst = false }
    u.uBurst.value *= Math.exp(-dt * 2.8)
  })

  return <group ref={group}>
    <points frustumCulled={false}>
      <bufferGeometry ref={geometry}>
        <bufferAttribute attach="attributes-position" args={[attributes.position, 3]} />
        <bufferAttribute attach="attributes-aFrom" args={[attributes.from, 3]} />
        <bufferAttribute attach="attributes-aColor" args={[attributes.color, 3]} />
        <bufferAttribute attach="attributes-aColorFrom" args={[attributes.colorFrom, 3]} />
        <bufferAttribute attach="attributes-aOrder" args={[attributes.order, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[attributes.size, 1]} />
        <bufferAttribute attach="attributes-aSeed" args={[attributes.seed, 1]} />
        <bufferAttribute attach="attributes-aDust" args={[attributes.dust, 1]} />
      </bufferGeometry>
      <shaderMaterial ref={material} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader}
        transparent depthWrite={false} blending={AdditiveBlending} />
    </points>
  </group>
}

const dustVertex = /* glsl */`
  attribute float aSeed;
  uniform float uTime, uPixelRatio, uMotion;
  varying float vTwinkle;
  void main() {
    vec3 p = position + vec3(sin(uTime * .05 + aSeed * 30.), cos(uTime * .04 + aSeed * 20.), 0.) * .25 * uMotion;
    vTwinkle = .45 + .55 * sin(uTime * (.4 + aSeed) * uMotion + aSeed * 60.);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (1. + aSeed * 1.8) * uPixelRatio * 9. / -mv.z;
  }`
const dustFragment = /* glsl */`
  uniform vec3 uColor;
  varying float vTwinkle;
  void main() {
    float d = length(gl_PointCoord - .5);
    if (d > .5) discard;
    gl_FragColor = vec4(uColor, smoothstep(.5, 0., d) * vTwinkle * .55);
  }`

// A deep field of faint points that drifts with the cursor for parallax depth.
function DustField({ pointerRef, reducedMotion }) {
  const group = useRef(), material = useRef()
  const { gl } = useThree()
  const { positions, seeds } = useMemo(() => {
    const random = seededRandom(5), n = 900
    const positions = new Float32Array(n * 3), seeds = new Float32Array(n)
    for (let i = 0; i < n; i++) { positions.set([(random() - .5) * 30, (random() - .5) * 18, -2 - random() * 14], i * 3); seeds[i] = random() }
    return { positions, seeds }
  }, [])
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uPixelRatio: { value: 1 }, uMotion: { value: reducedMotion ? 0 : 1 }, uColor: { value: new Vector3(...[0x8f, 0xa6, 0xc8].map(v => v / 255)) } }), [reducedMotion])
  useFrame(({ clock }, delta) => {
    const k = 1 - Math.exp(-Math.min(delta, .05) * 2)
    if (material.current) { material.current.uniforms.uTime.value = clock.elapsedTime; material.current.uniforms.uPixelRatio.value = gl.getPixelRatio() }
    if (group.current) {
      group.current.rotation.y += (pointerRef.current.x * .05 - group.current.rotation.y) * k
      group.current.rotation.x += (-pointerRef.current.y * .03 - group.current.rotation.x) * k
    }
  })
  return <group ref={group}><points frustumCulled={false}>
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      <bufferAttribute attach="attributes-aSeed" args={[seeds, 1]} />
    </bufferGeometry>
    <shaderMaterial ref={material} uniforms={uniforms} vertexShader={dustVertex} fragmentShader={dustFragment} transparent depthWrite={false} blending={AdditiveBlending} />
  </points></group>
}

class SceneBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

const INTERACTIVE = 'a,button,input,textarea,select,label,[role="button"],article,p,h1,h2,h3,li,nav,.no-drag'

export default function ParticleScene({ kind, ready, reducedMotion }) {
  const pointerRef = useRef({ x: 0, y: 0, active: false })
  const interactionRef = useRef({ dragging: false, dx: 0, dy: 0, moved: 0, hover: false, burst: false })

  useEffect(() => {
    const act = interactionRef.current
    let last = null
    const move = event => {
      pointerRef.current.x = event.clientX / window.innerWidth * 2 - 1
      pointerRef.current.y = -(event.clientY / window.innerHeight * 2 - 1)
      pointerRef.current.active = event.pointerType !== 'touch' || act.dragging
      if (act.dragging && last) {
        act.dx += event.clientX - last.x; act.dy += event.clientY - last.y
        act.moved += Math.abs(event.clientX - last.x) + Math.abs(event.clientY - last.y)
        last = { x: event.clientX, y: event.clientY }
      }
    }
    const down = event => {
      if (event.button !== 0 || event.target.closest(INTERACTIVE) || !act.hover) return
      act.dragging = true; act.moved = 0; last = { x: event.clientX, y: event.clientY }
      document.documentElement.dataset.dragging = 'true'
    }
    const up = () => {
      if (act.dragging && act.moved < 6) act.burst = true
      act.dragging = false; last = null
      delete document.documentElement.dataset.dragging
    }
    const leave = () => { pointerRef.current.active = false; up() }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    window.addEventListener('blur', leave)
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('blur', leave)
      document.documentElement.removeEventListener('pointerleave', leave)
      delete document.documentElement.dataset.sculpture
    }
  }, [])

  return <div className="particle-scene" aria-hidden="true">
    <SceneBoundary>
      <Canvas dpr={[1, 1.75]} camera={{ position: [0, 0, 9], fov: 40 }} gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }} fallback={null}>
        <DustField pointerRef={pointerRef} reducedMotion={reducedMotion} />
        <MorphCloud kind={kind} ready={ready} pointerRef={pointerRef} interactionRef={interactionRef} reducedMotion={reducedMotion} />
      </Canvas>
    </SceneBoundary>
  </div>
}

