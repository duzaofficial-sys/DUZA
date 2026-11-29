'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

const typeIcons = {
  order: '🧾',
  message: '💬',
  review: '📝',
  promotion: '⭐',
  low_stock: '⚠️',
  announcement: '📣'
}

export default function Notifications({ vendorId, onRead }) {
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)

    // Check for low stock and add a notification if one doesn't already exist for it today
    const { data: lowStockProducts } = await supabase
      .from('products')
      .select('id, name, stock')
      .eq('vendor_id', vendorId)
      .lte('stock', 3)

    for (const p of lowStockProducts || []) {
      const { data: existing } = await supabase
        .from('notifications')
        .select('id')
        .eq('vendor_id', vendorId)
        .eq('type', 'low_stock')
        .ilike('message', `%${p.name}%`)
        .maybeSingle()

      if (!existing) {
        await supabase.from('notifications').insert({
          vendor_id: vendorId,
          type: 'low_stock',
          message: `${p.name} is running low (${p.stock} left)`
        })
      }
    }

    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('vendor_id', vendorId)
      .order('id', { ascending: false })
    setNotifications(data || [])
    setLoading(false)
  }

  async function markRead(id) {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id)
    setNotifications(notifications.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
    onRead?.()
  }

  async function markAllRead() {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id)
    if (unreadIds.length === 0) return
    await supabase.from('notifications').update({ is_read: true }).in('id', unreadIds)
    setNotifications(notifications.map((n) => ({ ...n, is_read: true })))
    onRead?.()
  }

  const visible = filter === 'all' ? notifications : notifications.filter((n) => n.type === filter)
  const unreadCount = notifications.filter((n) => !n.is_read).length

  if (loading) return <p className="text-muted">Loading notifications...</p>

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Notifications</h1>
          <p className="text-muted">{unreadCount} unread</p>
        </div>
        <button onClick={markAllRead} className="btn btn-secondary">Mark All Read</button>
      </div>

      <div className="card" style={{ marginBottom: 20, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {['all', 'order', 'message', 'review', 'promotion','announcement', 'low_stock'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={filter === f ? 'btn' : 'btn btn-secondary'}
            style={{ padding: '6px 12px', fontSize: 13 }}
          >
            {f === 'all' ? 'All' : f.replace('_', ' ')}
          </button>
        ))}
      </div>

      {visible.length === 0 && <p className="text-muted">No notifications.</p>}
      {visible.map((n) => (
        <div
          key={n.id}
          onClick={() => !n.is_read && markRead(n.id)}
          className="card"
          style={{
            marginBottom: 10,
            display: 'flex',
            gap: 12,
            alignItems: 'center',
            cursor: n.is_read ? 'default' : 'pointer',
            background: n.is_read ? 'white' : 'var(--tint)',
            borderLeft: n.is_read ? '4px solid transparent' : '4px solid #D4AF37'
          }}
        >
          <span style={{ fontSize: 22 }}>{typeIcons[n.type] || '📌'}</span>
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontWeight: n.is_read ? 400 : 700 }}>{n.message}</p>
            <p className="text-muted" style={{ fontSize: 12, margin: '2px 0 0' }}>
              {new Date(n.created_at).toLocaleString()}
            </p>
          </div>
          {!n.is_read && <span className="badge badge-orange">New</span>}
        </div>
      ))}
    </div>
  )
}