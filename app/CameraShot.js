'use client'
import { useEffect, useRef, useState } from 'react'

export default function CameraShot({ label, stamp, preview, onCapture, disabled }) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const fileRef = useRef(null)

  function stop() {
    if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setOpen(false)
  }
  useEffect(() => stop, [])
  useEffect(() => {
    if (open && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
      videoRef.current.play().catch(() => {})
    }
  }, [open])

  async function start() {
    setError('')
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (fileRef.current) fileRef.current.click()
      return
    }
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false })
      setOpen(true)
    } catch (e) {
      setError('The camera is blocked. Allow the camera for DUZA in your browser settings, then try again.')
    }
  }

  function send(source, w, h) {
    const c = document.createElement('canvas')
    c.width = Math.round(w)
    c.height = Math.round(h)
    const g = c.getContext('2d')
    g.drawImage(source, 0, 0, c.width, c.height)
    const size = Math.max(14, Math.round(c.width / 38))
    const text = (stamp ? stamp + ' · ' : '') + new Date().toLocaleString('en-GB')
    g.font = size + 'px Arial'
    const width = g.measureText(text).width + 16
    g.fillStyle = 'rgba(0,0,0,0.6)'
    g.fillRect(0, c.height - size - 14, width, size + 14)
    g.fillStyle = '#fff'
    g.fillText(text, 8, c.height - 10)
    c.toBlob((blob) => blob && onCapture(blob), 'image/jpeg', 0.82)
  }

  function snap() {
    const v = videoRef.current
    if (!v || !v.videoWidth) return
    const s = Math.min(1, 1280 / v.videoWidth)
    send(v, v.videoWidth * s, v.videoHeight * s)
    stop()
  }

  function onFile(e) {
    const file = e.target.files && e.target.files[0]
    e.target.value = ''
    if (!file) return
    const img = new Image()
    img.onload = () => {
      const s = Math.min(1, 1280 / img.width)
      send(img, img.width * s, img.height * s)
    }
    img.src = URL.createObjectURL(file)
  }

  return (
    <div style={{ flex: 1, minWidth: 140 }}>
      <button type="button" className="btn btn-secondary" style={{ width: '100%', padding: preview ? 4 : 18 }} onClick={start} disabled={disabled}>
        {preview ? <img src={preview} alt="" style={{ width: '100%', borderRadius: 10, display: 'block' }} /> : '📷 ' + label}
      </button>
      {preview && <small className="text-muted">Tap the photo to retake it</small>}
      {error && <p style={{ color: 'var(--danger)', fontSize: 12, margin: '4px 0 0' }}>{error}</p>}
      <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
      {open && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100001, background: '#000', display: 'flex', flexDirection: 'column' }}>
          <video ref={videoRef} playsInline muted style={{ flex: 1, minHeight: 0, width: '100%', objectFit: 'cover' }} />
          <div style={{ display: 'flex', gap: 10, padding: 16, justifyContent: 'center' }}>
            <button type="button" className="btn btn-secondary" onClick={stop}>Cancel</button>
            <button type="button" className="btn" onClick={snap}>📸 Take photo</button>
          </div>
        </div>
      )}
    </div>
  )
}