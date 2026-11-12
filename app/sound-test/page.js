'use client'
import { playSound } from '../sounds'

export default function SoundTest() {
  return (
    <div className="container" style={{ maxWidth: 420, textAlign: 'center', paddingTop: 60 }}>
      <h1 style={{ color: 'var(--ink)' }}>Sound test</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Tap each button to hear it.</p>
      <div style={{ display: 'grid', gap: 10 }}>
               <button className="btn" onClick={() => playSound('whoosh')}>🛒 Whoosh (cart arrives)</button>
        <button className="btn" onClick={() => playSound('login')}>🔑 Login sound</button>
        <button className="btn" onClick={() => playSound('click')}>👆 Click (terms)</button>
        <button className="btn" onClick={() => playSound('pop')}>🛍️ Add to cart click</button>
        <button className="btn" onClick={() => playSound('chime')}>🎉 Chime (order confirmed)</button>
      </div>
    </div>
  )
}