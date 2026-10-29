const letters = [
  { ch: 'D', x1: '2.2em', y1: '-1.3em', r1: '-40deg', x2: '1.7em', y2: '0.6em', r2: '18deg', d: '0s' },
  { ch: 'U', x1: '-1.0em', y1: '1.3em', r1: '42deg', x2: '0.8em', y2: '-0.6em', r2: '-20deg', d: '0.08s' },
  { ch: 'Z', x1: '-2.1em', y1: '-1.0em', r1: '-52deg', x2: '-0.8em', y2: '0.7em', r2: '25deg', d: '0.16s' },
  { ch: 'A', x1: '-3.3em', y1: '0.9em', r1: '32deg', x2: '-1.7em', y2: '-0.5em', r2: '-15deg', d: '0.24s' }
]

export default function DuzaLogo({ size = 64, tone = 'dark', showBar = true }) {
  const color = tone === 'light' ? '#d4a62a' : '#0f3d2e'

  return (
    <div className="duza-logo" style={{ fontSize: size, color }} aria-label="DUZA" role="img">
      <div className="duza-word" aria-hidden="true">
        {letters.map((l) => (
          <span
            key={l.ch}
            className="duza-letter"
            style={{
              '--x1': l.x1,
              '--y1': l.y1,
              '--r1': l.r1,
              '--x2': l.x2,
              '--y2': l.y2,
              '--r2': l.r2,
              animationDelay: l.d
            }}
          >
            {l.ch}
          </span>
        ))}
      </div>
      {showBar && <div className="duza-bar" />}
    </div>
  )
}