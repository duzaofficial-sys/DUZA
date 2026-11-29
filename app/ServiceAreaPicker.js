'use client'
import { useState } from 'react'
import { locations, searchLocations } from './locations'

export default function ServiceAreaPicker({ selected, onChange, servesAll, onServesAllChange, mainLocation }) {
  const [query, setQuery] = useState('')
  const { states, campuses } = searchLocations(query, 40)
  const options = [...states, ...campuses].filter((l) => l.name !== mainLocation)

  function toggle(name) {
    onChange(selected.includes(name) ? selected.filter((n) => n !== name) : [...selected, name])
  }

  const chip = (on) => ({
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: 600,
    padding: '7px 12px',
    borderRadius: 999,
    border: on ? '2px solid #D4AF37' : '2px solid var(--border)',
    background: on ? 'var(--gold-tint)' : 'var(--surface)',
    color: 'var(--ink)'
  })

  return (
    <div style={{ marginBottom: 16 }}>
      <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>Other places you deliver to (optional)</p>
      <p className="text-muted" style={{ fontSize: 12, marginBottom: 8 }}>
        Your main location is set in My Store. Pick whole states, or search for a university.
      </p>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, marginBottom: 10 }}>
        <input type="checkbox" checked={servesAll} onChange={(e) => onServesAllChange(e.target.checked)} />
        All locations
      </label>

      {!servesAll && (
        <>
          {selected.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              {selected.map((name) => (
                <span key={name} onClick={() => toggle(name)} style={chip(true)}>
                  ✓ {locations.find((l) => l.name === name)?.alias || name} ✕
                </span>
              ))}
            </div>
          )}

          <input
            className="input"
            placeholder="Search a state or university..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ marginBottom: 10 }}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {options.map((l) => {
              const on = selected.includes(l.name)
              return (
                <span key={l.shortName} onClick={() => toggle(l.name)} style={chip(on)}>
                  {on ? '✓ ' : ''}{l.name}
                </span>
              )
            })}
            {options.length === 0 && <span className="text-muted" style={{ fontSize: 13 }}>No match.</span>}
          </div>
          {!query && <p className="text-muted" style={{ fontSize: 12, margin: '8px 0 0' }}>Showing states. Type to find a university.</p>}
        </>
      )}
    </div>
  )
}