'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

import { categories } from '../categories'

const emptyForm = {
  id: null,
  name: '',
  description: '',
  category: '',
  price: '',
  discount_price: '',
  stock: '',
  sku: '',
  is_active: true,
  imageFiles: [],
  imagePreviews: [],
  existingImages: [],
  variants: [],
  removedVariantIds: [],
vendor_delivers: false, vendor_delivery_fee: ''
}

export default function Products({ vendorId }) {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('newest')
  const [filterStatus, setFilterStatus] = useState('all')

  useEffect(() => {
    loadProducts()
  }, [])

  async function loadProducts() {
    setLoading(true)
    const { data } = await supabase.from('products').select('*').eq('vendor_id', vendorId).order('id', { ascending: false })
    setProducts(data || [])
    setLoading(false)
  }

  function openAddForm() {
    setForm(emptyForm)
    setShowForm(true)
    setMessage('')
  }

  async function openEditForm(p) {
    const { data: variantRows } = await supabase
      .from('product_variants')
      .select('*')
      .eq('product_id', p.id)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })

    setForm({
      id: p.id,
      name: p.name || '',
      description: p.description || '',
      category: p.category || '',
      price: p.price || '',
      discount_price: p.discount_price || '',
      stock: p.stock || '',
      sku: p.sku || '',
      is_active: p.is_active,
      imageFiles: [],
      imagePreviews: [],
      existingImages: p.images ? p.images.split(',').filter(Boolean) : [],
      variants: (variantRows || []).map((v) => ({
        id: v.id,
        size: v.size || '',
        color: v.color || '',
        price: v.price === null || v.price === undefined ? '' : String(v.price),
        stock: String(v.stock ?? 0)
      })),
      removedVariantIds: [],
      vendor_delivery_fee: p.vendor_delivery_fee === null || p.vendor_delivery_fee === undefined ? '' : String(p.vendor_delivery_fee)
    })
    setShowForm(true)
    setMessage('')
  }

  function handleImageSelect(e) {
    const files = Array.from(e.target.files)
    const previews = files.map((f) => URL.createObjectURL(f))
    setForm({ ...form, imageFiles: files, imagePreviews: previews })
  }

  function removeExistingImage(url) {
    setForm({ ...form, existingImages: form.existingImages.filter((i) => i !== url) })
  }

  function addVariant() {
    setForm({ ...form, variants: [...form.variants, { id: null, size: '', color: '', price: '', stock: '' }] })
  }

  function changeVariant(index, field, value) {
    setForm({
      ...form,
      variants: form.variants.map((v, i) => (i === index ? { ...v, [field]: value } : v))
    })
  }

  function removeVariant(index) {
    const v = form.variants[index]
    setForm({
      ...form,
      variants: form.variants.filter((_, i) => i !== index),
      removedVariantIds: v.id ? [...form.removedVariantIds, v.id] : form.removedVariantIds
    })
  }

  async function uploadImages(files) {
    const urls = []
    for (const file of files) {
      const ext = file.name.split('.').pop()
      const path = `${vendorId}-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
      const { error } = await supabase.storage.from('vendor-logos').upload(path, file)
      if (error) throw error
      const { data } = supabase.storage.from('vendor-logos').getPublicUrl(path)
      urls.push(data.publicUrl)
    }
    return urls
  }

  async function handleSave() {
    if (!form.name.trim() || !form.price) {
      setMessage('Product name and price are required.')
      return
    }

    // Check the options (sizes and colours)
    const rows = form.variants.map((v, i) => ({
      id: v.id,
      size: String(v.size || '').trim(),
      color: String(v.color || '').trim(),
      price: v.price === '' || v.price === null || v.price === undefined ? null : parseFloat(v.price),
      stock: parseInt(v.stock || 0) || 0,
      order: i
    }))
    const seen = {}
    for (const r of rows) {
      if (!r.size && !r.color) {
        setMessage('Each option needs a size or a colour. Remove the empty rows.')
        return
      }
      if (r.price !== null && !(r.price > 0)) {
        setMessage('An option price must be more than 0, or leave it empty to use the main price.')
        return
      }
      const key = (r.size + '|' + r.color).toLowerCase()
      if (seen[key]) {
        setMessage('You added the same option twice: ' + [r.size, r.color].filter(Boolean).join(' / '))
        return
      }
      seen[key] = true
    }
    const variantTotal = rows.reduce((sum, r) => sum + r.stock, 0)

    setSaving(true)
    setMessage('')

    let newImageUrls = []
    try {
      if (form.imageFiles.length > 0) {
        newImageUrls = await uploadImages(form.imageFiles)
      }
    } catch (err) {
      setMessage('Image upload failed: ' + err.message)
      setSaving(false)
      return
    }

    const allImages = [...form.existingImages, ...newImageUrls].join(',')

    const payload = {
      vendor_id: vendorId,
      name: form.name,
      description: form.description,
      category: form.category,
      price: parseFloat(form.price),
      discount_price: form.discount_price ? parseFloat(form.discount_price) : null,
      stock: rows.length > 0 ? variantTotal : parseInt(form.stock || 0),
      sku: form.sku,
      images: allImages,
      is_active: form.is_active,
      vendor_delivery_fee: form.vendor_delivers && form.vendor_delivery_fee !== '' ? parseFloat(form.vendor_delivery_fee) : null,  
    }

    let error
    let productId = form.id
    if (form.id) {
      const res = await supabase.from('products').update(payload).eq('id', form.id)
      error = res.error
    } else {
      const res = await supabase.from('products').insert(payload).select('id').single()
      error = res.error
      if (res.data) productId = res.data.id
    }

    // Save the options
    if (!error && form.removedVariantIds.length > 0) {
      const del = await supabase.from('product_variants').delete().in('id', form.removedVariantIds)
      if (del.error) error = del.error
    }
    if (!error) {
      for (const r of rows.filter((x) => x.id)) {
        const up = await supabase
          .from('product_variants')
          .update({ size: r.size || null, color: r.color || null, price: r.price, stock: r.stock, sort_order: r.order })
          .eq('id', r.id)
        if (up.error) {
          error = up.error
          break
        }
      }
    }
    if (!error) {
      const fresh = rows.filter((x) => !x.id)
      if (fresh.length > 0) {
        const ins = await supabase.from('product_variants').insert(
          fresh.map((r) => ({
            product_id: productId,
            size: r.size || null,
            color: r.color || null,
            price: r.price,
            stock: r.stock,
            sort_order: r.order
          }))
        )
        if (ins.error) error = ins.error
      }
    }
    // All options removed: go back to a single stock number
    if (!error && rows.length === 0 && form.removedVariantIds.length > 0) {
      await supabase.from('products').update({ stock: parseInt(form.stock || 0) }).eq('id', productId)
    }

    setSaving(false)
    if (error) {
      setMessage('Error: ' + error.message)
      return
    }
    setShowForm(false)
    loadProducts()
  }

  async function handleDelete(id) {
    if (!confirm('Delete this product? This cannot be undone.')) return
    const { data, error } = await supabase.from('products').delete().eq('id', id).select()
    if (error) {
      alert('This product could not be deleted because it already has orders, reviews, messages or a promotion linked to it. Use Deactivate instead, which hides it from the shop.')
      return
    }
    if (!data || data.length === 0) {
      alert('The delete was blocked. Check that the delete permission was added for products.')
      return
    }
    loadProducts()
  }

  async function handleDuplicate(p) {
    const { id, created_at, has_variants, ...rest } = p
    const { data: copy, error } = await supabase
      .from('products')
      .insert({ ...rest, name: p.name + ' (Copy)' })
      .select('id')
      .single()
    if (error || !copy) {
      alert('Could not duplicate this product.')
      return
    }
    if (p.has_variants) {
      const { data: variantRows } = await supabase
        .from('product_variants')
        .select('size, color, price, stock, sort_order')
        .eq('product_id', p.id)
      if (variantRows && variantRows.length > 0) {
        await supabase.from('product_variants').insert(variantRows.map((v) => ({ ...v, product_id: copy.id })))
      }
    }
    loadProducts()
  }

  async function toggleActive(p) {
    await supabase.from('products').update({ is_active: !p.is_active }).eq('id', p.id)
    loadProducts()
  }

  let visibleProducts = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
  if (filterStatus === 'active') visibleProducts = visibleProducts.filter((p) => p.is_active)
  if (filterStatus === 'inactive') visibleProducts = visibleProducts.filter((p) => !p.is_active)
  if (filterStatus === 'lowstock') visibleProducts = visibleProducts.filter((p) => p.stock <= 3)

  if (sortBy === 'priceLow') visibleProducts = [...visibleProducts].sort((a, b) => a.price - b.price)
  if (sortBy === 'priceHigh') visibleProducts = [...visibleProducts].sort((a, b) => b.price - a.price)
  if (sortBy === 'stockLow') visibleProducts = [...visibleProducts].sort((a, b) => a.stock - b.stock)

  const formVariantTotal = form.variants.reduce((sum, v) => sum + (parseInt(v.stock || 0) || 0), 0)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Products</h1>
          <p className="text-muted">Manage everything you're selling.</p>
        </div>
        <button onClick={openAddForm} className="btn">➕ Add Product</button>
      </div>

      {!showForm && (
        <>
          <div className="card" style={{ marginBottom: 20, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <input className="input" style={{ marginBottom: 0, flex: 1, minWidth: 180 }} placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="input" style={{ marginBottom: 0, width: 160 }} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="newest">Newest First</option>
              <option value="priceLow">Price: Low to High</option>
              <option value="priceHigh">Price: High to Low</option>
              <option value="stockLow">Stock: Low to High</option>
            </select>
            <select className="input" style={{ marginBottom: 0, width: 160 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="all">All Products</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
              <option value="lowstock">Low Stock (≤3)</option>
            </select>
          </div>

          {loading && <p className="text-muted">Loading products...</p>}
          {!loading && visibleProducts.length === 0 && <p className="text-muted">No products match.</p>}

          <div className="grid">
            {visibleProducts.map((p) => {
              const images = p.images ? p.images.split(',').filter(Boolean) : []
              return (
                <div key={p.id} className="card">
                  <div style={{
                    height: 130, borderRadius: 8, marginBottom: 10, background: images[0] ? `url(${images[0]}) center/cover` : 'var(--tint)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36, position: 'relative'
                  }}>
                    {!images[0] && '🛍️'}
                    <span className={p.is_active && !p.admin_hidden ? 'badge badge-green' : 'badge badge-orange'} style={{ position: 'absolute', top: 8, left: 8 }}>
                      {p.admin_hidden ? 'Removed by DUZA' : p.is_active ? 'Active' : 'Inactive'}
                    </span>
                    {p.stock <= 3 && <span className="badge badge-orange" style={{ position: 'absolute', top: 8, right: 8 }}>Low Stock</span>}
                  </div>
                  <h3 style={{ fontSize: 15, marginBottom: 4 }}>{p.name}</h3>
                  <p className="text-muted" style={{ fontSize: 12, marginBottom: 6 }}>{p.category || 'Uncategorized'} {p.sku ? `· SKU: ${p.sku}` : ''}</p>
                  <p style={{ marginBottom: 8 }}>
                    {p.discount_price ? (
                      <>
                        <span style={{ fontWeight: 700, color: 'var(--ink)' }}>₦{p.discount_price}</span>{' '}
                        <span style={{ textDecoration: 'line-through', color: 'var(--text-muted)', fontSize: 13 }}>₦{p.price}</span>
                      </>
                    ) : (
                      <span style={{ fontWeight: 700, color: 'var(--ink)' }}>₦{p.price}</span>
                    )}
                  </p>
                  <p className="text-muted" style={{ fontSize: 13, marginBottom: 10 }}>
                    Stock: {p.stock}{p.has_variants ? ' (all sizes and colours)' : ''}
                  </p>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button onClick={() => openEditForm(p)} className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 13 }}>Edit</button>
                    <button onClick={() => handleDuplicate(p)} className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 13 }}>Duplicate</button>
                    <button onClick={() => toggleActive(p)} className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 13 }}>
                      {p.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button onClick={() => handleDelete(p.id)} className="btn btn-danger" style={{ padding: '6px 10px', fontSize: 13 }}>Delete</button>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {showForm && (
        <div className="card" style={{ borderTop: '5px solid #d4a62a', maxWidth: 600 }}>
          <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>{form.id ? 'Edit Product' : 'Add Product'}</h3>

          <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Product Name</label>
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />

          <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Description</label>
          <textarea className="input" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />

          <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Category</label>
          <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            <option value="">Select Category</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>

          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Price (₦)</label>
              <input className="input" type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Discount Price (₦, optional)</label>
              <input className="input" type="number" value={form.discount_price} onChange={(e) => setForm({ ...form, discount_price: e.target.value })} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                {form.variants.length > 0 ? 'Total Stock (from your options)' : 'Stock Quantity'}
              </label>
              <input
                className="input"
                type="number"
                disabled={form.variants.length > 0}
                value={form.variants.length > 0 ? formVariantTotal : form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>SKU</label>
              <input className="input" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
              <p className="text-muted" style={{ fontSize: 12, marginTop: -10, marginBottom: 10 }}>
                (Optional reference number — e.g. PC-BLK-001 — helps you track this item in your own records)
              </p>
            </div>
          </div>

          <div style={{ background: 'var(--tint)', borderRadius: 10, padding: 14, marginBottom: 16 }}>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Sizes and colours (optional)</label>
            <p className="text-muted" style={{ fontSize: 12, margin: '0 0 12px' }}>
              Add options when buyers must choose, like shoe sizes, clothing sizes, colours or perfume volumes (30ml, 50ml, 100ml).
              Each option has its own stock. Leave an option's price empty to use the main price above.
            </p>

            {form.variants.map((v, i) => (
              <div key={v.id || 'new-' + i} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8, alignItems: 'center' }}>
                <input
                  className="input"
                  style={{ marginBottom: 0, flex: '1 1 110px' }}
                  placeholder="Size (42, M, 50ml)"
                  value={v.size}
                  onChange={(e) => changeVariant(i, 'size', e.target.value)}
                />
                <input
                  className="input"
                  style={{ marginBottom: 0, flex: '1 1 100px' }}
                  placeholder="Colour"
                  value={v.color}
                  onChange={(e) => changeVariant(i, 'color', e.target.value)}
                />
                <input
                  className="input"
                  inputMode="numeric"
                  style={{ marginBottom: 0, width: 120 }}
                  placeholder="Price ₦ (optional)"
                  value={v.price}
                  onChange={(e) => changeVariant(i, 'price', e.target.value.replace(/[^0-9.]/g, ''))}
                />
                <input
                  className="input"
                  inputMode="numeric"
                  style={{ marginBottom: 0, width: 80 }}
                  placeholder="Stock"
                  value={v.stock}
                  onChange={(e) => changeVariant(i, 'stock', e.target.value.replace(/[^0-9]/g, ''))}
                />
                <button
                  type="button"
                  onClick={() => removeVariant(i)}
                  aria-label="Remove option"
                  style={{ background: '#dc2626', color: 'white', border: 'none', borderRadius: '50%', width: 26, height: 26, cursor: 'pointer', fontSize: 12 }}
                >
                  ✕
                </button>
              </div>
            ))}

            <button type="button" onClick={addVariant} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 13 }}>
              ➕ Add option
            </button>
            {form.variants.length > 0 && (
              <p className="text-muted" style={{ fontSize: 12, margin: '10px 0 0' }}>
                {form.variants.length} option{form.variants.length === 1 ? '' : 's'} · {formVariantTotal} in stock altogether.
                If you set a price for an option, the discount price is not used for that option.
              </p>
            )}
          </div>
          {form.id && (
            <div style={{ background: 'var(--tint)', borderRadius: 10, padding: 12, marginBottom: 16 }}>
              {form.vendor_delivers ? (
                <>
                  <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Delivery fee for this product (₦)</label>
                  <input className="input" type="number" value={form.vendor_delivery_fee} onChange={(e) => setForm({ ...form, vendor_delivery_fee: e.target.value })} />
                  <p className="text-muted" style={{ fontSize: 12, margin: 0 }}>
                    DUZA marked this product as too big for its riders, so you deliver it yourself and keep this fee.
                  </p>
                </>
              ) : (
                <p className="text-muted" style={{ fontSize: 13, margin: 0 }}>
                  🛵 DUZA riders deliver this product. DUZA sets the delivery fee.
                </p>
              )}
            </div>
          )}
          <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Product Images</label>
          {form.existingImages.length > 0 && (
            <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
              {form.existingImages.map((url) => (
                <div key={url} style={{ position: 'relative' }}>
                  <img src={url} style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 8 }} />
                  <button onClick={() => removeExistingImage(url)} style={{ position: 'absolute', top: -6, right: -6, background: '#dc2626', color: 'white', border: 'none', borderRadius: '50%', width: 20, height: 20, cursor: 'pointer', fontSize: 11 }}>✕</button>
                </div>
              ))}
            </div>
          )}
          <input type="file" accept="image/*" multiple onChange={handleImageSelect} style={{ marginBottom: 10 }} />
          {form.imagePreviews.length > 0 && (
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
              {form.imagePreviews.map((url) => (
                <img key={url} src={url} style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 8, border: '2px solid #d4a62a' }} />
              ))}
            </div>
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, fontSize: 14 }}>
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Active (visible in the store)
          </label>

          {message && <p style={{ color: 'var(--danger)', marginBottom: 12 }}>{message}</p>}

          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={handleSave} disabled={saving} className="btn" style={{ padding: 14, opacity: saving ? 0.6 : 1 }}>
              {saving ? 'Saving...' : form.id ? 'Save Changes' : 'Add Product'}
            </button>
            <button onClick={() => setShowForm(false)} className="btn btn-secondary" style={{ padding: 14 }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}