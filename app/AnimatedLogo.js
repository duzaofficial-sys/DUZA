'use client'
import { playSound, warmUp } from './sounds'
import { useEffect, useRef, useState } from 'react'

// Pieces of the DUZA logo, positioned as a percentage of the whole logo frame.
const P = {
  "cart": {
    "left": 23.983,
    "top": 1.392,
    "width": 74.625,
    "height": 50.0
  },
  "speed1": {
    "left": 8.779,
    "top": 16.709,
    "width": 33.191,
    "height": 6.329
  },
  "speed2": {
    "left": 1.499,
    "top": 26.076,
    "width": 41.435,
    "height": 6.456
  },
  "speed3": {
    "left": 14.561,
    "top": 35.443,
    "width": 32.334,
    "height": 6.582
  },
  "wheelL": {
    "left": 52.57,
    "top": 51.772,
    "width": 11.67,
    "height": 12.658
  },
  "wheelR": {
    "left": 73.448,
    "top": 51.899,
    "width": 11.991,
    "height": 12.785
  },
  "d": {
    "left": 13.276,
    "top": 63.418,
    "width": 24.197,
    "height": 34.81
  },
  "u": {
    "left": 38.116,
    "top": 72.278,
    "width": 20.236,
    "height": 25.57
  },
  "z": {
    "left": 57.495,
    "top": 72.152,
    "width": 19.593,
    "height": 25.316
  },
  "a": {
    "left": 74.732,
    "top": 72.025,
    "width": 21.734,
    "height": 25.823
  }
}

const LETTERS = [
  { key: 'd', fx: -0.34, fy: -0.3, fr: '-40deg', delay: 0 },
  { key: 'u', fx: 0.3, fy: -0.38, fr: '32deg', delay: 0.12 },
  { key: 'z', fx: -0.28, fy: 0.34, fr: '-28deg', delay: 0.24 },
  { key: 'a', fx: 0.36, fy: 0.28, fr: '45deg', delay: 0.36 }
]
const SPEED = ['speed1', 'speed2', 'speed3']
const ALL = ['d', 'u', 'z', 'a', 'cart', 'wheelL', 'wheelR', 'speed1', 'speed2', 'speed3']

function place(key) {
  const p = P[key]
  return { left: p.left + '%', top: p.top + '%', width: p.width + '%', height: p.height + '%' }
}

/*
  The DUZA letters scatter in and form the name, then the cart races in from the left
  and joins them.

  on="dark"  -> use on a dark background (the logo turns light green and gold)
  on="light" -> use on a light background (the original green logo)
  onDone     -> called when the animation has finished and held for holdMs
*/
export default function AnimatedLogo({ on = 'dark', onDone, holdMs = 700, size = 'min(78vw, 520px)' }) {
  const [ready, setReady] = useState(false)
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  const dir = on === 'dark' ? '/logo/light/' : '/logo/'

  useEffect(() => {
        warmUp()
    let finished = false
    let loaded = 0
    function go() {
      if (finished) return
      finished = true
      setReady(true)
    }
    ALL.forEach((key) => {
      const img = new Image()
      img.onload = img.onerror = () => {
        loaded += 1
        if (loaded === ALL.length) go()
      }
      img.src = dir + key + '.png'
    })
    const fallback = setTimeout(go, 2500)
    return () => clearTimeout(fallback)
  }, [dir])

  useEffect(() => {
    if (!ready) return
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(() => doneRef.current && doneRef.current(), reduce ? 500 : 2500 + holdMs)
    const whoosh = reduce ? null : setTimeout(() => playSound('whoosh'), 1380)
    return () => {
      clearTimeout(timer)
      if (whoosh) clearTimeout(whoosh)
    }
  }, [ready, holdMs])

  return (
    <div className="dzl" style={{ '--s': size }} role="img" aria-label="DUZA">
      <style>{`
        .dzl { width: var(--s); max-width: 100%; }
        .dzl-frame { position: relative; width: 100%; aspect-ratio: 934 / 790; }
        .dzl-frame img { position: absolute; display: block; pointer-events: none; user-select: none; }
        .dzl-layer { position: absolute; inset: 0; }

        .dzl-letter { animation: dzl-letter 1.05s cubic-bezier(0.2, 0.85, 0.25, 1.08) both; }
        @keyframes dzl-letter {
          0% { opacity: 0; transform: translate(calc(var(--s) * var(--fx)), calc(var(--s) * var(--fy))) rotate(var(--fr)) scale(0.3); }
          55% { opacity: 1; }
          100% { opacity: 1; transform: none; }
        }

        .dzl-cart { animation: dzl-cart 0.95s cubic-bezier(0.16, 0.8, 0.24, 1) 1.45s both; }
        @keyframes dzl-cart {
          0% { opacity: 0; transform: translateX(calc(var(--s) * -1.2)); filter: blur(6px); }
          14% { opacity: 1; }
          80% { transform: translateX(calc(var(--s) * 0.018)); filter: blur(0); }
          100% { opacity: 1; transform: none; filter: blur(0); }
        }

        .dzl-speed { transform-origin: 44% 50%; animation: dzl-speed 1s cubic-bezier(0.16, 0.8, 0.24, 1) 1.5s both; }
        @keyframes dzl-speed {
          0% { opacity: 0; transform: translateX(calc(var(--s) * -1.2)) scaleX(2.4); }
          18% { opacity: 0.95; }
          78% { transform: translateX(calc(var(--s) * -0.01)) scaleX(1.3); }
          100% { opacity: 1; transform: none; }
        }

        .dzl-wheel { transform-origin: 50% 50%; animation: dzl-wheel 0.95s cubic-bezier(0.16, 0.8, 0.24, 1) 1.45s both; }
        @keyframes dzl-wheel { from { transform: rotate(-1080deg); } to { transform: rotate(0deg); } }

        @media (prefers-reduced-motion: reduce) {
          .dzl-letter, .dzl-cart, .dzl-speed, .dzl-wheel { animation: none; }
        }
      `}</style>

      <div className="dzl-frame">
        {ready && (
          <>
            {LETTERS.map((l) => (
              <img
                key={l.key}
                className="dzl-letter"
                src={dir + l.key + '.png'}
                alt=""
                draggable={false}
                style={{ ...place(l.key), '--fx': l.fx, '--fy': l.fy, '--fr': l.fr, animationDelay: l.delay + 's' }}
              />
            ))}

            <div className="dzl-layer dzl-speed">
              {SPEED.map((key) => (
                <img key={key} src={dir + key + '.png'} alt="" draggable={false} style={place(key)} />
              ))}
            </div>

            <div className="dzl-layer dzl-cart">
              <img src={dir + 'cart.png'} alt="" draggable={false} style={place('cart')} />
              <img className="dzl-wheel" src={dir + 'wheelL.png'} alt="" draggable={false} style={place('wheelL')} />
              <img className="dzl-wheel" src={dir + 'wheelR.png'} alt="" draggable={false} style={place('wheelR')} />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
