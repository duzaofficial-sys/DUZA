'use client'
import { useState } from 'react'
import AnimatedLogo from '../AnimatedLogo'

// A page just for looking at the logo animation. You can delete this folder after you have seen it.
export default function LogoTest() {
  const [run, setRun] = useState(0)
  const [on, setOn] = useState('dark')
  return (
    <div
      style={{
        minHeight: '100vh',
        background: on === 'dark' ? '#0b3a2c' : '#faf8f0',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 28
      }}
    >
      <AnimatedLogo key={run + on} on={on} />
      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn" onClick={() => setRun(run + 1)}>Replay</button>
        <button className="btn btn-secondary" onClick={() => setOn(on === 'dark' ? 'light' : 'dark')}>
          Switch background
        </button>
      </div>
    </div>
  )
}
