import { useRef } from 'react'

/**
 * Tilts its content toward the cursor in 3D and moves a soft glare with it.
 * Writes CSS variables directly, so pointer movement never re-renders React.
 * Children marked with .tilt-lift float above the surface via translateZ.
 */
export default function Tilt({ as: Tag = 'div', className = '', max = 9, children, ...props }) {
  const ref = useRef(null)
  const frame = useRef(0)
  function update(event) {
    if (event.pointerType === 'touch') return
    const el = ref.current
    const rect = el.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    const y = (event.clientY - rect.top) / rect.height
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty('--rx', `${(.5 - y) * max}deg`)
      el.style.setProperty('--ry', `${(x - .5) * max * 1.25}deg`)
      el.style.setProperty('--gx', `${x * 100}%`)
      el.style.setProperty('--gy', `${y * 100}%`)
      el.dataset.tilting = 'true'
    })
  }
  function reset() {
    cancelAnimationFrame(frame.current)
    const el = ref.current
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
    delete el.dataset.tilting
  }
  return <Tag ref={ref} className={`tilt ${className}`} onPointerMove={update} onPointerLeave={reset} {...props}>
    {children}
    <span className="tilt-glare" aria-hidden="true" />
  </Tag>
}
