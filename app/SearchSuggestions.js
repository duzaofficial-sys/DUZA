'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../lib/supabaseClient'

const RECENT_KEY = 'duzaRecentSearches'
const money = (v) => '₦' + Number(v || 0).toLocaleString()
const likeSafe = (s) => s.replace(/[\\%_]/g, (m) => '\\' + m)

function readRecent() {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    return Array.isArray(v) ? v.slice(0, 5) : []
  } catch (e) {
    return []
  }
}
function saveRecent(text) {
  const t = String(text || '').trim()
  if (!t) return
  try {
    const next = [t, ...readRecent().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 5)
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch (e) {}
}

function Bold({ text, q }) {
  const s = String(text || '')
  const i = q ? s.toLowerCase().indexOf(q.toLowerCase()) : -1
  if (i < 0) return <>{s}</>
  return (
    <>
      {s.slice(0, i)}
      <strong>{s.slice(i, i + q.length)}</strong>
      {s.slice(i + q.length)}
    </>
  )
}

export default function SearchSuggestions({ value, onChange, onSubmit, run, locationNode, searchIcon }) {
  const router = useRouter()
  const wrapRef = useRef(null)
  const counter = useRef(0)
  const [open, setOpen] = useState(false)
  const [products, setProducts] = useState([])
  const [shops, setShops] = useState([])
  const [loading, setLoading] = useState(false)
  const [recent, setRecent] = useState([])
  const [active, setActive] = useState(-1)

  const q = value.trim()
  const searching = q.length >= 2

  // Look up matches 250 ms after the customer stops typing. Late answers are ignored.
  useEffect(() => {
    if (!searching) {
      setProducts([])
      setShops([])
      setLoading(false)
      return
    }
    setLoading(true)
    const id = ++counter.current
    const timer = setTimeout(async () => {
      const safe = likeSafe(q)
      const [p, s] = await Promise.all([
        supabase
          .from('products')
          .select('id, name, price, discount_price, images, category')
          .eq('is_active', true)
          .eq('admin_hidden', false)
          .ilike('name', '%' + safe + '%')
          .order('is_featured', { ascending: false })
          .limit(6),
        supabase
          .from('vendors')
          .select('id, name, logo_url')
          .gt('subscription_expires_at', new Date().toISOString())
          .ilike('name', '%' + safe + '%')
          .limit(3)
      ])
      if (id !== counter.current) return
      setProducts(p.data || [])
      setShops(s.data || [])
      setLoading(false)
      setActive(-1)
    }, 250)
    return () => clearTimeout(timer)
  }, [q])

  // Close when tapping anywhere else
  useEffect(() => {
    function onDown(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
    }
  }, [])

  const rows = searching
    ? [...products.map((p) => ({ kind: 'product', p })), ...shops.map((s) => ({ kind: 'shop', s })), { kind: 'search' }]
    : recent.map((text) => ({ kind: 'recent', text }))
  const showList = open && (searching || recent.length > 0)
  const nothing = searching && !loading && products.length === 0 && shops.length === 0

  function choose(row) {
    setOpen(false)
    if (row.kind === 'product') router.push('/product/' + row.p.id)
    else if (row.kind === 'shop') router.push('/shop/' + row.s.id)
    else if (row.kind === 'recent') {
      saveRecent(row.text)
      onChange(row.text)
      run(row.text)
    } else {
      saveRecent(q)
      run(q)
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      setOpen(false)
      return
    }
    if (!showList) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(rows.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(-1, a - 1))
    } else if (e.key === 'Enter' && active >= 0 && rows[active]) {
      e.preventDefault()
      choose(rows[active])
    }
  }

  function row(index, key, content, onClick) {
    return (
      <div
        key={key}
        id={'dz-sug-' + index}
        role="option"
        aria-selected={active === index}
        className={'dz-sug-row' + (active === index ? ' on' : '')}
        onMouseEnter={() => setActive(index)}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClick}
      >
        {content}
      </div>
    )
  }

  return (
    <div className="dz-search-wrap" ref={wrapRef}>
      <style>{`
        .dz-search-wrap { flex: 1; max-width: 760px; width: 100%; position: relative; }
        .dz-search-wrap .topbar-search { max-width: none !important; width: 100% !important; }
        .dz-sug { position: absolute; left: 0; right: 0; top: calc(100% + 8px); z-index: 8500; max-height: 60vh; overflow-y: auto; padding: 6px; background: var(--surface, #fff); border: 1px solid var(--border, #E5E7EB); border-radius: 16px; box-shadow: 0 14px 34px rgba(0,0,0,0.25); }
        .dz-sug-title { display: flex; justify-content: space-between; align-items: center; padding: 8px 10px 4px; font-size: 11px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; color: var(--text-muted, #6B7280); }
        .dz-sug-title button { background: none; border: none; color: var(--text-muted, #6B7280); font-size: 12px; cursor: pointer; text-transform: none; letter-spacing: 0; }
        .dz-sug-row { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 6px 10px; border-radius: 12px; cursor: pointer; color: var(--text, #1F2937); }
        .dz-sug-row.on { background: var(--tint, #E6F7ED); }
        .dz-sug-thumb { width: 38px; height: 38px; border-radius: 10px; flex-shrink: 0; background-color: var(--tint, #E6F7ED); background-size: cover; background-position: center; display: flex; align-items: center; justify-content: center; font-size: 18px; }
        .dz-sug-main { flex: 1; min-width: 0; line-height: 1.25; }
        .dz-sug-name { font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .dz-sug-name strong { font-weight: 800; }
        .dz-sug-sub { font-size: 12px; color: var(--text-muted, #6B7280); }
        .dz-sug-price { font-weight: 700; font-size: 14px; color: var(--price, #B8860B); flex-shrink: 0; }
        .dz-sug-empty { padding: 14px 12px; font-size: 14px; color: var(--text-muted, #6B7280); }
      `}</style>

      <form
        className="topbar-search"
        onSubmit={(e) => {
          saveRecent(q)
          setOpen(false)
          onSubmit(e)
        }}
      >
        {locationNode}
        <input
          value={value}
          onChange={(e) => {
            onChange(e.target.value)
            setRecent(readRecent())
            setOpen(true)
          }}
          onFocus={() => {
            setRecent(readRecent())
            setOpen(true)
          }}
          onKeyDown={onKeyDown}
          placeholder="Search for products, vendors and more..."
          aria-label="Search"
          role="combobox"
          aria-expanded={showList}
          aria-controls="dz-sug"
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? 'dz-sug-' + active : undefined}
          autoComplete="off"
        />
        <button type="submit" aria-label="Search">{searchIcon}</button>
      </form>

      {showList && (
        <div className="dz-sug" id="dz-sug" role="listbox">
          {searching && loading && products.length === 0 && shops.length === 0 && <div className="dz-sug-empty">Searching...</div>}
          {nothing && <div className="dz-sug-empty">No matches. Try another word.</div>}

          {searching && products.length > 0 && <div className="dz-sug-title">Products</div>}
          {searching &&
            products.map((p, i) => {
              const image = p.images ? p.images.split(',').filter(Boolean)[0] : null
              const price = p.discount_price && Number(p.discount_price) < Number(p.price) ? p.discount_price : p.price
              return row(
                i,
                'p' + p.id,
                <>
                  <div className="dz-sug-thumb" style={image ? { backgroundImage: 'url(' + image + ')' } : undefined}>{!image && '🛍️'}</div>
                  <div className="dz-sug-main">
                    <div className="dz-sug-name"><Bold text={p.name} q={q} /></div>
                    <div className="dz-sug-sub">{p.category || 'Product'}</div>
                  </div>
                  <div className="dz-sug-price">{money(price)}</div>
                </>,
                () => choose({ kind: 'product', p })
              )
            })}

          {searching && shops.length > 0 && <div className="dz-sug-title">Shops</div>}
          {searching &&
            shops.map((s, j) =>
              row(
                products.length + j,
                's' + s.id,
                <>
                  <div className="dz-sug-thumb" style={s.logo_url ? { backgroundImage: 'url(' + s.logo_url + ')' } : undefined}>{!s.logo_url && '🏪'}</div>
                  <div className="dz-sug-main">
                    <div className="dz-sug-name"><Bold text={s.name} q={q} /></div>
                  </div>
                  <div className="dz-sug-sub">Shop</div>
                </>,
                () => choose({ kind: 'shop', s })
              )
            )}

          {searching &&
            row(
              products.length + shops.length,
              'all',
              <div className="dz-sug-main"><div className="dz-sug-name">Search for “{q}”</div></div>,
              () => choose({ kind: 'search' })
            )}

          {!searching && recent.length > 0 && (
            <div className="dz-sug-title">
              Recent searches
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  try {
                    localStorage.removeItem(RECENT_KEY)
                  } catch (e) {}
                  setRecent([])
                }}
              >
                Clear
              </button>
            </div>
          )}
          {!searching &&
            recent.map((text, i) =>
              row(
                i,
                'r' + i,
                <div className="dz-sug-main"><div className="dz-sug-name">🕘 {text}</div></div>,
                () => choose({ kind: 'recent', text })
              )
            )}
        </div>
      )}
    </div>
  )
}