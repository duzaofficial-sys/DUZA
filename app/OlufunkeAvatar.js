export default function OlufunkeAvatar({ size = 56 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Olufunke, your DUZA guide">
      <circle cx="50" cy="50" r="50" fill="#fdf3d6" />
      {/* long hair behind */}
      <path d="M22 52 C18 24 34 8 50 8 C66 8 82 24 78 52 C80 70 84 84 86 97 L14 97 C16 84 20 70 22 52 Z" fill="#120d0b" />
      {/* dress */}
      <path d="M18 100 C18 80 33 72 50 72 C67 72 82 80 82 100 Z" fill="#0f3d2e" />
      <path d="M37 74 Q50 86 63 74" stroke="#d4a62a" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {/* neck and necklace */}
      <rect x="43" y="57" width="14" height="19" rx="6" fill="#52301f" />
      <path d="M41.5 76 Q50 82 58.5 76" stroke="#e6c35a" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <circle cx="50" cy="81.2" r="1.3" fill="#e6c35a" />
      {/* face */}
      <ellipse cx="50" cy="44" rx="18" ry="21" fill="#6d4231" />
      <ellipse cx="45" cy="34" rx="7" ry="3.2" fill="#9a6247" opacity="0.35" />
      <circle cx="36" cy="52" r="4.6" fill="#b0654d" opacity="0.28" />
      <circle cx="64" cy="52" r="4.6" fill="#b0654d" opacity="0.28" />
      {/* brows */}
      <path d="M36.5 37.8 Q42 34.6 47.5 37" stroke="#120d0b" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      <path d="M52.5 37 Q58 34.6 63.5 37.8" stroke="#120d0b" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      {/* eyes */}
      <path d="M37.5 43.2 Q42 40 46.5 43.2 Q42 46.4 37.5 43.2 Z" fill="#f7efe6" />
      <path d="M53.5 43.2 Q58 40 62.5 43.2 Q58 46.4 53.5 43.2 Z" fill="#f7efe6" />
      <circle cx="42" cy="43.2" r="2" fill="#1a0f0a" />
      <circle cx="58" cy="43.2" r="2" fill="#1a0f0a" />
      <circle cx="42.7" cy="42.5" r="0.7" fill="#ffffff" />
      <circle cx="58.7" cy="42.5" r="0.7" fill="#ffffff" />
      <path d="M37 43.4 Q42 39 47 43.4" stroke="#120d0b" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <path d="M53 43.4 Q58 39 63 43.4" stroke="#120d0b" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      {/* nose and smile */}
      <path d="M48.3 50 Q50 52.4 51.7 50" stroke="#3d2216" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity="0.8" />
      <path d="M43 56 Q50 62.4 57 56 Q50 58.8 43 56 Z" fill="#8a3340" />
      {/* hair on top, side-parted */}
      <path d="M29 47 C24 22 39 9 52 10 C67 11 77 24 71 47 C68 35 62 28 54 24 C46 28 36 35 29 47 Z" fill="#120d0b" />
      <path d="M36 20 C46 12 60 14 67 24" stroke="#4a3a33" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity="0.7" />
      {/* long hair falling over the shoulders */}
      <path d="M27 46 C21 62 21 80 25 95 C32 87 34 68 33 50 Z" fill="#1b1411" />
      <path d="M73 46 C79 62 79 80 75 95 C68 87 66 68 67 50 Z" fill="#1b1411" />
      <path d="M26 66 C25 76 26 86 28 92" stroke="#4a3a33" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.6" />
      <path d="M74 66 C75 76 74 86 72 92" stroke="#4a3a33" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.6" />
      {/* earrings */}
      <circle cx="31.5" cy="53" r="2.3" fill="#d4a62a" />
      <circle cx="68.5" cy="53" r="2.3" fill="#d4a62a" />
      <circle cx="31.5" cy="57" r="1.4" fill="#e6c35a" />
      <circle cx="68.5" cy="57" r="1.4" fill="#e6c35a" />
    </svg>
  )
}