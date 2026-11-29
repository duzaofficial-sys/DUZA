'use client'
import { useEffect, useRef } from 'react'

export default function CategoryScroller({ tiles, category, counts, total, onPick }) {
  const ref = useRef(null)
  const s = useRef({ pos: 0, ready: false, resumeAt: 0, down: false, hover: false, startX: 0, startLeft: 0, moved: 0 })
  const copies = [...tiles, ...tiles, ...tiles]

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const st = s.current
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

    function start() {
      const set = el.scrollWidth / 3
      if (set > 0 && !st.ready) {
        el.scrollLeft = set
        st.pos = el.scrollLeft
        st.ready = true
      }
    }
    start()

    let raf
    function tick() {
      if (!st.ready) start()
      const set = el.scrollWidth / 3
      if (st.ready && set > 0) {
        if (!st.down && !st.hover && !reduce && Date.now() >= st.resumeAt) {
          st.pos += 0.6
          el.scrollLeft = st.pos
        } else {
          st.pos = el.scrollLeft
        }
        // Loop forever in both directions
        if (el.scrollLeft >= set * 2) {
          el.scrollLeft -= set
          st.pos = el.scrollLeft
        } else if (el.scrollLeft < 1) {
          el.scrollLeft += set
          st.pos = el.scrollLeft
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const st = s.current
  const hold = (ms) => {
    st.resumeAt = Date.now() + ms
  }

  return (
    <div
      ref={ref}
      className="no-scrollbar"
      onMouseEnter={() => { st.hover = true }}
      onMouseLeave={() => { st.hover = false; hold(600); st.down = false }}
      onPointerDown={(e) => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return
        st.down = true
        st.moved = 0
        st.startX = e.clientX
        st.startLeft = ref.current.scrollLeft
        ref.current.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!st.down) return
        const dx = e.clientX - st.startX
        st.moved = Math.max(st.moved, Math.abs(dx))
        ref.current.scrollLeft = st.startLeft - dx
      }}
      onPointerUp={() => {
        st.down = false
        hold(1800)
      }}
      onPointerCancel={() => {
        st.down = false
        hold(1800)
      }}
      onTouchStart={() => { st.down = true; st.moved = 0 }}
      onTouchEnd={() => { st.down = false; hold(2500) }}
      onTouchCancel={() => { st.down = false; hold(2500) }}
      onWheel={() => hold(1800)}
      style={{
        display: 'flex',
        overflowX: 'auto',
        overscrollBehaviorX: 'contain',
        padding: '2px 0 4px',
        cursor: 'grab',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitMaskImage: 'linear-gradient(to right, transparent, #000 5%, #000 95%, transparent)',
        maskImage: 'linear-gradient(to right, transparent, #000 5%, #000 95%, transparent)'
      }}
    >
      {copies.map((c, i) => {
        const active = c.name === 'All' ? !category : category === c.name
        const count = c.name === 'All' ? total : counts[c.name] || 0
        return (
          <div
            key={c.name + '-' + i}
            onClick={() => {
              if (st.moved > 6) return
              onPick(c.name)
            }}
            style={{ flex: '0 0 76px', marginRight: 8, textAlign: 'center', cursor: 'pointer' }}
          >
            <div
              style={{
                width: 54,
                height: 54,
                margin: '0 auto 5px',
                borderRadius: '50%',
                background: active ? '#D4AF37' : 'var(--gold-tint)',
                border: active ? '2px solid #0B5E1E' : '2px solid transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 24,
                transition: 'transform 0.2s, background 0.2s'
              }}
            >
              {c.icon}
            </div>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink)', lineHeight: 1.2, minHeight: 26}}>{c.name}</div>
            <div className="text-muted" style={{ fontSize: 10.5 }}>{count} items</div>
          </div>
        )
      })}
    </div>
  )
}