'use client'
import { useState, useRef, useEffect } from 'react'
import { findLocation, locationLabel, searchLocations } from './locations'

export default function LocationPicker({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const ref = useRef(null)

  useEffect(() => {
    function onOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('touchstart', onOutside)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('touchstart', onOutside)
    }
  }, [])

  const current = findLocation(value)
  const label = current
    ? current.type === 'state'
      ? current.state
      : current.alias || current.name
    : value || 'All locations'
  const { states, campuses } = searchLocations(query, 60)
  const first = states[0] || campuses[0]

  function pick(name) {
    onChange(name)
    setOpen(false)
    setQuery('')
  }

  return (
    <div ref={ref} style={{ display: 'contents' }}>
      <button type="button" className="loc-btn" onClick={() => setOpen(!open)} aria-label="Choose location">
        <span>📍</span>
        <span className="loc-label">{label}</span>
        <span style={{ fontSize: 10 }}>▾</span>
      </button>

      {open && (
        <div className="loc-pop">
          <div className="loc-pop-search">
            <input
              autoFocus
              placeholder="Search a state or university..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setOpen(false)
                  setQuery('')
                }
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (first) pick(first.name)
                }
              }}
            />
          </div>

          {!query && (
            <div className="loc-item" onClick={() => pick('')}>🌍 All locations</div>
          )}

          {states.length > 0 && (
            <>
              <div className="loc-group">STATES</div>
              {states.map((l) => (
                <div key={l.shortName} className={l.name === value ? 'loc-item on' : 'loc-item'} onClick={() => pick(l.name)}>
                  {l.name}
                </div>
              ))}
            </>
          )}

          {campuses.length > 0 && (
            <>
              <div className="loc-group">UNIVERSITIES</div>
              {campuses.map((l) => (
                <div key={l.shortName} className={l.name === value ? 'loc-item on' : 'loc-item'} onClick={() => pick(l.name)}>
                  {locationLabel(l)}
                  <span className="text-muted" style={{ fontSize: 12 }}> · {l.state}</span>
                </div>
              ))}
            </>
          )}

          {!query && <div className="loc-empty">Type to find your university.</div>}
          {query && states.length === 0 && campuses.length === 0 && <div className="loc-empty">No match for "{query}"</div>}
        </div>
      )}
    </div>
  )
}