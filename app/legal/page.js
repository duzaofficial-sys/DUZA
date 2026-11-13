import { docs, docOrder, LEGAL_UPDATED } from './content'

export const metadata = { title: 'Terms and Policies | DUZA' }

export default function LegalHome() {
  return (
    <div className="container" style={{ maxWidth: 720, paddingTop: 30, paddingBottom: 50 }}>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Terms and policies</h1>
      <p className="text-muted" style={{ marginBottom: 22 }}>
        The rules for using DUZA, in plain language. Last updated {LEGAL_UPDATED}.
      </p>
      {docOrder.map((slug) => (
        <a key={slug} href={'/legal/' + slug} className="card" style={{ display: 'block', marginBottom: 12 }}>
          <strong style={{ color: 'var(--ink)', fontSize: 17 }}>{docs[slug].title}</strong>
          <p className="text-muted" style={{ margin: '4px 0 0', fontSize: 14 }}>{docs[slug].short}</p>
        </a>
      ))}
    </div>
  )
}