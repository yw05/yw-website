// Pure geometry for every section sculpture. Each shape is a list of layers:
// { paths: polyline[], color, weight, size, quiet }; quiet layers carry no light pulses. The scene samples them into
// a fixed number of particles so one point cloud can morph between all of them.
import { circle, outlineBox, rectangle, segment } from './wireframeUtils'
import { seededRandom } from './particleUtils'

export const PALETTE = {
  structure: '#9DB2CC',
  detail: '#62789A',
  gold: '#E2BC74',
  dust: '#7286A6',
}

function about() {
  // A fitted regression surface with observed points and their residuals.
  const surface = [], scatter = [], residual = [], axes = []
  const f = (x, z) => .55 * Math.sin(x * .95) * Math.cos(z * .8) + .22 * Math.sin(x * .45 + z * 1.2)
  const span = 2.6, lines = 16, res = 48
  for (let i = 0; i <= lines; i++) {
    const a = -span + i / lines * span * 2
    surface.push(Array.from({ length: res + 1 }, (_, j) => { const b = -span + j / res * span * 2; return [a, f(a, b), b] }))
    surface.push(Array.from({ length: res + 1 }, (_, j) => { const b = -span + j / res * span * 2; return [b, f(b, a), a] }))
  }
  const random = seededRandom(42)
  for (let i = 0; i < 46; i++) {
    const x = (random() - .5) * span * 1.8, z = (random() - .5) * span * 1.8
    const fit = f(x, z), y = fit + (random() - .5) * 1.3
    circle(scatter, [x, y, z], .045, 'xy', [1, 1], 10)
    circle(scatter, [x, y, z], .045, 'yz', [1, 1], 10)
    residual.push([[x, fit, z], [x, y, z]])
  }
  const o = [-span, -1.35, -span]
  segment(axes, o, [span + .3, -1.35, -span])
  segment(axes, o, [-span, 1.65, -span])
  segment(axes, o, [-span, -1.35, span + .3])
  for (let i = 1; i <= 5; i++) {
    const t = -span + i / 5 * span * 2
    segment(axes, [t, -1.35, -span], [t, -1.35, -span + .12])
    segment(axes, [-span, -1.35, t], [-span + .12, -1.35, t])
  }
  return [
    { paths: surface, color: PALETTE.structure, weight: .55 },
    { paths: axes, color: PALETTE.detail, weight: .7 },
    { paths: residual, color: PALETTE.gold, weight: .45 },
    { paths: scatter, color: PALETTE.gold, weight: 1, size: 1.25 },
  ]
}

function education() {
  // The Campanile (Sather Tower), drawn as an architectural wireframe.
  const structure = [], detail = [], gold = []
  const face = (u, y, depth, side) => side < 2 ? [u, y, depth * (side === 0 ? 1 : -1)] : [depth * (side === 2 ? 1 : -1), y, u]
  outlineBox(structure, [0, -.77, 0], [1.1, 4.62, 1.1])
  for (const y of [-3.2, -3.09, -2.94, 1.58, 1.7, 2.47, 2.62, 3.28, 3.42]) outlineBox(structure, [0, y, 0], [y < -2.9 ? 1.43 : 1.34, .07, y < -2.9 ? 1.43 : 1.34])
  for (let side = 0; side < 4; side++) {
    const plane = side < 2 ? 'xy' : 'yz'
    rectangle(detail, face(0, -.75, .557, side), .87, 4.29, plane)
    for (const y of [-2.35, -1.63, -.91, -.19, .53]) rectangle(structure, face(0, y, .563, side), .075, .31, plane)
    for (let y = -2.85; y < 1.4; y += .32) segment(detail, face(-.53, y, .554, side), face(.53, y, .554, side))
    rectangle(structure, face(0, 2.08, .555, side), 1.1, .68, plane)
    for (const r of [.225, .267]) circle(r === .225 ? gold : structure, face(0, 2.08, .566, side), r, plane, [1, 1], 48)
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2
      segment(gold, face(Math.sin(a) * .18, 2.08 + Math.cos(a) * .18, .57, side), face(Math.sin(a) * .22, 2.08 + Math.cos(a) * .22, .57, side))
    }
    segment(gold, face(0, 2.08, .575, side), face(.13, 2.16, .575, side))
    segment(gold, face(0, 2.08, .575, side), face(-.035, 2.255, .575, side))
    for (const x of [-.54, -.18, .18, .54]) segment(structure, face(x, 2.68, .54, side), face(x, 3.13, .54, side))
    for (const x of [-.36, 0, .36]) {
      structure.push(Array.from({ length: 21 }, (_, i) => face(x + Math.cos(i / 20 * Math.PI) * .15, 3.1 + Math.sin(i / 20 * Math.PI) * .15, .545, side)))
      gold.push([face(x - .06, 2.83, .46, side), face(x - .045, 2.94, .46, side), face(x, 2.97, .46, side), face(x + .045, 2.94, .46, side), face(x + .06, 2.83, .46, side), face(x - .06, 2.83, .46, side)])
    }
    rectangle(structure, face(0, 3.58, .5, side), 1, .22, plane)
    for (const x of [-.66, .66]) segment(structure, face(x, 3.72, .66, side), [0, 4.88, 0])
    for (const t of [.25, .5, .75]) {
      const w = 1.32 * (1 - t)
      segment(detail, face(-w / 2, 3.72 + t * 1.16, w / 2, side), face(w / 2, 3.72 + t * 1.16, w / 2, side))
    }
    rectangle(structure, face(0, -2.72, .561, side), .24, .42, plane)
  }
  outlineBox(structure, [0, 3.72, 0], [1.35, .07, 1.35])
  segment(gold, [0, 4.88, 0], [0, 5.11, 0])
  circle(gold, [0, 5.02, 0], .035, 'xy', [1, 1], 12)
  rectangle(detail, [0, -3.27, 0], 3.4, 3.4, 'xz')
  return [
    { paths: structure, color: PALETTE.structure, weight: .85 },
    { paths: detail, color: PALETTE.detail, weight: .5 },
    { paths: gold, color: PALETTE.gold, weight: .95 },
  ]
}

function experience() {
  // An open laptop with a rising trend on screen. Few lines, all of them evenly drawn.
  const shell = [], detail = [], bars = [], trend = []
  const width = 4, depth = 2.5, height = 2.5, lean = .26
  const deck = (x, z, y = 0) => [x, y, z]
  // Screen coordinates: u across, v up from the hinge, lifted slightly off the glass by `out`.
  const screen = (u, v, out = 0) => [u, v * Math.cos(lean) + out * Math.sin(lean) + .06, -depth / 2 - v * Math.sin(lean) + out * Math.cos(lean)]

  shell.push(roundedRect(0, 0, width, depth, .2).map(([x, z]) => deck(x, z)))
  shell.push(roundedRect(0, 0, width, depth, .2).map(([x, z]) => deck(x, z, -.1)))
  shell.push(roundedRect(0, height / 2, width, height, .2).map(([u, v]) => screen(u, v)))
  detail.push(roundedRect(0, height / 2, width - .28, height - .28, .1).map(([u, v]) => screen(u, v)))

  for (let row = 0; row < 4; row++) for (let key = 0; key < 12; key++) {
    detail.push(roundedRect((key - 5.5) * .29, -.82 + row * .27, .21, .18, .04, 3).map(([x, z]) => deck(x, z)))
  }
  detail.push(roundedRect(0, .73, 1.25, .62, .08).map(([x, z]) => deck(x, z)))

  const values = [.42, .58, .52, .82, .98, 1.26, 1.5], x = i => (i - 3) * .46, floor = .4
  segment(detail, screen(-1.62, floor), screen(1.62, floor))
  values.forEach((value, i) => {
    const top = floor + value * .78
    for (let k = 0; k <= 6; k++) { const u = x(i) - .1 + k / 30; segment(bars, screen(u, floor), screen(u, top)) }
  })
  // Smoothstep between readings keeps the trend a single flowing stroke.
  const curve = []
  for (let i = 0; i < values.length - 1; i++) for (let k = 0; k < 14; k++) {
    const t = k / 14, e = t * t * (3 - 2 * t)
    curve.push([x(i) + t * .46, floor + .3 + (values[i] + (values[i + 1] - values[i]) * e) * .92])
  }
  const end = [x(6), floor + .3 + values[6] * .92]
  curve.push(end)
  for (const lift of [.03, .045]) trend.push(curve.map(([u, v]) => screen(u, v, lift)))
  for (const r of [.03, .06, .09]) trend.push(Array.from({ length: 25 }, (_, i) => screen(end[0] + Math.cos(i / 12 * Math.PI) * r, end[1] + Math.sin(i / 12 * Math.PI) * r, .04)))
  return [
    { paths: shell, color: PALETTE.structure, weight: .9 },
    { paths: detail, color: PALETTE.detail, weight: .5, quiet: true },
    { paths: bars, color: PALETTE.structure, weight: .4, quiet: true },
    { paths: trend, color: PALETTE.gold, weight: 1, size: 1.25 },
  ]
}

// A closed rounded rectangle as 2D points, for the caller to place on any plane.
function roundedRect(cx, cy, w, h, r, steps = 8) {
  const points = []
  for (const [sx, sy, start] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let i = 0; i <= steps; i++) {
      const a = (start + i / steps) * Math.PI / 2
      points.push([cx + sx * (w / 2 - r) + Math.cos(a) * r, cy + sy * (h / 2 - r) + Math.sin(a) * r])
    }
  }
  return [...points, points[0]]
}

function projects() {
  // A feed-forward network: layers of nodes, every edge carrying signal.
  const counts = [3, 5, 6, 5, 2], layers = [], edges = [], nodes = []
  for (let layer = 0; layer < counts.length; layer++) {
    const indices = []
    for (let i = 0; i < counts[layer]; i++) {
      const p = [(layer - 2) * 1.4, (i - (counts[layer] - 1) / 2) * .62, Math.sin(i * 1.1 + layer * .7) * .75]
      indices.push(p)
      circle(nodes, p, .09, 'xy', [1, 1], 14)
      circle(nodes, p, .09, 'yz', [1, 1], 14)
      circle(nodes, p, .09, 'xz', [1, 1], 14)
    }
    layers.push(indices)
  }
  for (let layer = 0; layer < layers.length - 1; layer++) for (const a of layers[layer]) for (const b of layers[layer + 1]) edges.push([a, b])
  return [
    { paths: edges, color: PALETTE.detail, weight: .55 },
    { paths: nodes, color: PALETTE.gold, weight: 1, size: 1.2 },
  ]
}

export const SHAPES = { about, education, experience, projects }

function bounds(layers) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const layer of layers) for (const path of layer.paths) for (const p of path) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]) }
  return { min, max }
}

/**
 * Samples a shape into exactly `count` particles, normalised to `extent` units
 * on its largest side. Leftover slots become a loose halo of dust so morphs
 * look like particles gathering rather than popping.
 */
export function sampleShape(kind, count, extent = 5.4, step = .03) {
  const layers = SHAPES[kind]()
  const { min, max } = bounds(layers)
  const center = min.map((v, k) => (v + max[k]) / 2)
  const scale = extent / Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2])
  const raw = []
  const random = seededRandom(kind.length * 97)
  for (const layer of layers) {
    const [r, g, b] = hexToRgb(layer.color).map(v => v * layer.weight)
    for (const path of layer.paths) {
      const seed = random()
      // Measure the polyline so every path gets a 0..1 progress for travelling pulses.
      let total = 0
      for (let i = 1; i < path.length; i++) total += dist(path[i - 1], path[i])
      let travelled = 0
      for (let i = 1; i < path.length; i++) {
        const from = path[i - 1], to = path[i], d = dist(from, to)
        const steps = Math.max(1, Math.ceil(d * scale / step))
        for (let s = 0; s < steps; s++) {
          const t = s / steps
          raw.push({
            p: from.map((v, k) => (v + (to[k] - v) * t - center[k]) * scale),
            c: [r, g, b], o: total ? (travelled + d * t) / total : 0, seed, size: layer.size || 1, quiet: layer.quiet,
          })
        }
        travelled += d
      }
    }
  }
  const positions = new Float32Array(count * 3), colors = new Float32Array(count * 3)
  const order = new Float32Array(count), sizes = new Float32Array(count), dust = new Float32Array(count)
  const used = Math.min(count, raw.length)
  // Spread the dropped points evenly so every layer thins out proportionally.
  const picks = new Uint32Array(count)
  for (let i = 0; i < count; i++) picks[i] = i
  if (raw.length > count) for (let i = 0; i < count; i++) picks[i] = Math.floor(i * raw.length / count)
  // Shuffle slot assignment so morphs between shapes cross over instead of sliding.
  const slots = shuffled(count, seededRandom(kind.length * 31 + 7))
  for (let i = 0; i < count; i++) {
    const slot = slots[i]
    if (i < used) {
      const q = raw[picks[i]]
      positions.set(q.p, slot * 3); colors.set(q.c, slot * 3)
      order[slot] = q.quiet ? -1 : q.o + q.seed * 3; sizes[slot] = q.size
    } else {
      const u = random() * Math.PI * 2, v = Math.acos(2 * random() - 1), rad = extent * (.55 + random() * .5)
      positions.set([Math.sin(v) * Math.cos(u) * rad, Math.cos(v) * rad * .7, Math.sin(v) * Math.sin(u) * rad * .6], slot * 3)
      const [r, g, b] = hexToRgb(PALETTE.dust).map(c => c * .28)
      colors.set([r, g, b], slot * 3)
      order[slot] = random() * 4; sizes[slot] = .7; dust[slot] = 1
    }
  }
  return { positions, colors, order, sizes, dust }
}

export function scatterCloud(count, radius = 7) {
  const random = seededRandom(3), positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const u = random() * Math.PI * 2, v = Math.acos(2 * random() - 1), r = radius * Math.cbrt(random())
    positions.set([Math.sin(v) * Math.cos(u) * r * 1.4, Math.cos(v) * r, Math.sin(v) * Math.sin(u) * r], i * 3)
  }
  return positions
}

function shuffled(count, random) {
  const a = Array.from({ length: count }, (_, i) => i)
  for (let i = count - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) }
function hexToRgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255] }
