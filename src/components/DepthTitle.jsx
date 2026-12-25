import { useEffect, useRef } from 'react'

/**
 * A headline whose letters rise toward the cursor and lean away from it,
 * like type set on a pinned surface. The accessible name stays the plain text.
 */
export default function DepthTitle({ text, className = '' }) {
  const ref = useRef(null)
  useEffect(() => {
    const root = ref.current
    const letters = [...root.querySelectorAll('.depth-letter')]
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0, target = null
    const state = letters.map(() => ({ z: 0, r: 0 }))
    const tick = () => {
      let moving = false
      letters.forEach((letter, i) => {
        let z = 0, r = 0
        if (target) {
          const rect = letter.getBoundingClientRect()
          const dx = target.x - (rect.left + rect.width / 2), dy = target.y - (rect.top + rect.height / 2)
          const influence = Math.max(0, 1 - Math.hypot(dx, dy * 1.4) / 260)
          z = influence * influence * 70
          r = Math.max(-1, Math.min(1, dx / 160)) * -22 * influence
        }
        const s = state[i]
        s.z += (z - s.z) * .16; s.r += (r - s.r) * .16
        if (Math.abs(z - s.z) + Math.abs(r - s.r) > .05) moving = true
        letter.style.transform = `translateZ(${s.z.toFixed(2)}px) rotateY(${s.r.toFixed(2)}deg)`
        letter.style.setProperty('--lift', (s.z / 70).toFixed(3))
      })
      frame = moving ? requestAnimationFrame(tick) : 0
    }
    const move = event => {
      if (!fine.matches || reduced.matches) return
      target = { x: event.clientX, y: event.clientY }
      if (!frame) frame = requestAnimationFrame(tick)
    }
    const leave = () => { target = null; if (!frame) frame = requestAnimationFrame(tick) }
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [text])
  return <h1 ref={ref} className={`depth-title ${className}`} aria-label={text}>
    {text.split(' ').map((word, w) => <span className="depth-word" aria-hidden="true" key={w}>
      {[...word].map((char, i) => <span className="depth-letter" data-char={char} key={i}>{char}</span>)}
    </span>)}
  </h1>
}
