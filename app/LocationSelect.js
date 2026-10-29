'use client'
import { useState, useRef, useEffect } from 'react'
import { findLocation, locationLabel, searchLocations } from './locations'

export default function LocationSelect({ value, onChange, style, placeholder = 'Search your state or university' }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const wrapRef = useRef(null)

  useEffect(() => {
    function onOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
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

  const selected = findLocation(value)
  const { states, campuses } = searchLocations(query, 60)
  const first = states[0] || campuses[0]

  function choose(l) {
    onChange(l.name)
    setOpen(false)
    setQuery('')
  }

  return (
    <div ref={wrapRef} style={{ position: 'relative', marginBottom: 14 }}>
      <input
        className="input"
        autoComplete="off"
        style={{ marginBottom: 0, ...style }}
        placeholder={selected ? locationLabel(selected) : placeholder}
        value={open ? query : selected ? locationLabel(selected) : ''}
        onFocus={() => {
          setOpen(true)
          setQuery('')
        }}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setOpen(false)
            setQuery('')
          }
          if (e.key === 'Enter' && open && first) {
            e.preventDefault()
            choose(first)
          }
        }}
      />
      {open && (
        <div className="loc-menu">
          {states.length > 0 && (
            <>
              <div className="loc-group">STATES</div>
              {states.map((l) => (
                <div key={l.shortName} className={l.name === value ? 'loc-item on' : 'loc-item'} onClick={() => choose(l)}>
                  {l.name}
                </div>
              ))}
            </>
          )}
          {campuses.length > 0 && (
            <>
              <div className="loc-group">UNIVERSITIES</div>
              {campuses.map((l) => (
                <div key={l.shortName} className={l.name === value ? 'loc-item on' : 'loc-item'} onClick={() => choose(l)}>
                  {locationLabel(l)}
                  <span className="text-muted" style={{ fontSize: 12 }}> · {l.town}, {l.state}</span>
                </div>
              ))}
            </>
          )}
          {!query && campuses.length === 0 && <div className="loc-empty">Showing states. Type to find your university.</div>}
          {query && states.length === 0 && campuses.length === 0 && (
            <div className="loc-empty">No match for "{query}"</div>
          )}
        </div>
      )}
    </div>
  )
}