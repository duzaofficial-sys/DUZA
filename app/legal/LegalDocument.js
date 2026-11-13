import { LEGAL_UPDATED } from './content'

export default function LegalDocument({ doc, compact = false }) {
  const body = { fontSize: compact ? 14 : 15, lineHeight: 1.65, margin: '0 0 10px' }
  return (
    <div>
      {!compact && <h1 style={{ color: 'var(--ink)', margin: '0 0 4px' }}>{doc.title}</h1>}
      <p className="text-muted" style={{ fontSize: 13, margin: '0 0 14px' }}>Last updated {LEGAL_UPDATED}</p>

      <div style={{ background: 'var(--tint)', borderRadius: 12, padding: '12px 16px', margin: '0 0 22px' }}>
        <strong style={{ color: 'var(--ink)' }}>In short</strong>
        <ul style={{ margin: '8px 0 0', paddingLeft: 20, lineHeight: 1.6, fontSize: compact ? 14 : 15 }}>
          {doc.summary.map((line, i) => <li key={i}>{line}</li>)}
        </ul>
      </div>

      {doc.sections.map((section, i) => (
        <section key={i} id={'section-' + (i + 1)} style={{ marginBottom: 22 }}>
          <h2 style={{ fontSize: compact ? 16 : 18, color: 'var(--ink)', margin: '0 0 8px' }}>
            {i + 1}. {section.title}
          </h2>
          {(section.paragraphs || []).map((text, j) => <p key={'p' + j} style={body}>{text}</p>)}
          {section.bullets && (
            <ul style={{ margin: '0 0 10px', paddingLeft: 22, lineHeight: 1.65, fontSize: compact ? 14 : 15 }}>
              {section.bullets.map((text, j) => <li key={j}>{text}</li>)}
            </ul>
          )}
          {(section.paragraphs2 || []).map((text, j) => <p key={'q' + j} style={body}>{text}</p>)}
        </section>
      ))}
    </div>
  )
}