export default function Loading() {
  return (
    <div className="duza-loader" role="status" aria-label="Loading">
      <style>{`
        .duza-loader { min-height: 60vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; }
        .duza-loader-mark { font-weight: 800; font-size: 34px; letter-spacing: 0.35em; padding-left: 0.35em; color: #d4a62a; animation: duzaPulse 1.2s ease-in-out infinite; }
        .duza-loader-bar { width: 140px; height: 4px; border-radius: 999px; background: rgba(212, 166, 42, 0.25); overflow: hidden; }
        .duza-loader-bar span { display: block; width: 45%; height: 100%; border-radius: 999px; background: #d4a62a; animation: duzaSlide 1.1s ease-in-out infinite; }
        @keyframes duzaPulse { 0%, 100% { opacity: 0.45; transform: scale(0.97); } 50% { opacity: 1; transform: scale(1); } }
        @keyframes duzaSlide { 0% { transform: translateX(-110%); } 100% { transform: translateX(300%); } }
        @media (prefers-reduced-motion: reduce) { .duza-loader-mark, .duza-loader-bar span { animation: none; } }
      `}</style>
      <div className="duza-loader-mark">DUZA</div>
      <div className="duza-loader-bar"><span /></div>
    </div>
  )
}