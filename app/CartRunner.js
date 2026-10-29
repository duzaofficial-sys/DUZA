export default function CartRunner({ size = 180, tone = 'dark', empty = false }) {
  const light = tone === 'light'
  const ink = light ? 'var(--tint)' : '#0f3d2e'
  const basketFill = light ? 'rgba(255,255,255,0.12)' : '#ffffff'
  const bag = light ? 'var(--tint)' : '#0f3d2e'
  const ground = light ? 'rgba(255,255,255,0.35)' : '#cbd5d0'
  const spoke = light ? '#0f3d2e' : '#ffffff'

  return (
    <svg
      width={size}
      height={Math.round(size * 0.65)}
      viewBox="0 0 200 130"
      aria-hidden="true"
      style={{ display: 'block', margin: '0 auto' }}
    >
      <line className="runner-ground" x1="4" y1="119" x2="196" y2="119" stroke={ground} strokeWidth="3" strokeLinecap="round" />

      <g className="runner-lines" stroke={ground} strokeWidth="3" strokeLinecap="round">
        <path d="M6 62 L26 62" />
        <path d="M12 74 L28 74" />
        <path d="M4 86 L22 86" />
      </g>

      <g className="runner-bob">
        <g className="runner-leg b" fill="none" stroke={ink} strokeWidth="8" strokeLinecap="round">
          <path d="M50 78 L50 111" />
          <path d="M46 115 L58 115" stroke="#d4a62a" strokeWidth="6" />
        </g>
        <g className="runner-leg" fill="none" stroke={ink} strokeWidth="8" strokeLinecap="round">
          <path d="M50 78 L50 111" />
          <path d="M46 115 L58 115" stroke="#d4a62a" strokeWidth="6" />
        </g>

        <path d="M50 78 L58 44" stroke="#d4a62a" strokeWidth="13" strokeLinecap="round" fill="none" />
        <circle cx="62" cy="29" r="11" fill="#f1c9a5" />
        <path d="M51 29 A11 11 0 0 1 73 29 Z" fill="#2b1d12" />
        <path d="M58 49 L90 64" stroke="#d4a62a" strokeWidth="7" strokeLinecap="round" fill="none" />
        <circle cx="91" cy="64" r="4.5" fill="#f1c9a5" />

        {!empty && (
          <>
            <rect x="108" y="38" width="18" height="18" rx="3" fill="#d4a62a" />
            <rect x="128" y="30" width="16" height="24" rx="3" fill={bag} />
            <path d="M132 30 Q136 22 140 30" stroke={bag} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        )}

        <path d="M88 64 L99 56" stroke={ink} strokeWidth="5" strokeLinecap="round" fill="none" />
        <polygon points="98,54 150,48 142,90 104,90" fill={basketFill} stroke={ink} strokeWidth="4" strokeLinejoin="round" />
        <path d="M115 52 L117 90 M133 50 L129 90 M101 72 L146 72" stroke={ink} strokeWidth="2" opacity="0.45" fill="none" />
        <path d="M104 90 L112 106 M142 90 L140 106" stroke={ink} strokeWidth="3.5" strokeLinecap="round" fill="none" />
      </g>

      <g className="runner-wheel" style={{ transformOrigin: '114px 108px' }}>
        <circle cx="114" cy="108" r="8" fill={ink} />
        <path d="M114 108 L120 108" stroke={spoke} strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <g className="runner-wheel" style={{ transformOrigin: '140px 108px' }}>
        <circle cx="140" cy="108" r="8" fill={ink} />
        <path d="M140 108 L146 108" stroke={spoke} strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  )
}