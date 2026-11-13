import { notFound } from 'next/navigation'
import { docs, docOrder } from '../content'
import LegalDocument from '../LegalDocument'

export async function generateMetadata({ params }) {
  const { doc } = await params
  return { title: docs[doc] ? docs[doc].title + ' | DUZA' : 'DUZA' }
}

export default async function LegalPage({ params }) {
  const { doc } = await params
  const current = docs[doc]
  if (!current) notFound()

  return (
    <div className="container" style={{ maxWidth: 760, paddingTop: 30, paddingBottom: 50 }}>
      <p style={{ fontSize: 14, marginBottom: 14 }}>
        <a href="/legal">← All terms and policies</a>
      </p>
      <LegalDocument doc={current} />
      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16, marginTop: 30, fontSize: 14 }}>
        <strong>Also read:</strong>{' '}
        {docOrder.filter((slug) => slug !== doc).map((slug, i) => (
          <span key={slug}>
            {i > 0 ? ' · ' : ''}
            <a href={'/legal/' + slug}>{docs[slug].title}</a>
          </span>
        ))}
      </div>
    </div>
  )
}