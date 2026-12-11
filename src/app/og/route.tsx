import { ImageResponse } from 'next/og'

export const dynamic = 'force-static'

/** Default 1200×630 social card for pages without their own image. Latin-only text: the built-in font has no Cyrillic. */
export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#f8f5ef',
          color: '#232120',
          border: '18px solid #e0d6c6',
        }}
      >
        <div style={{ display: 'flex' }}>
          <div style={{ width: 70, height: 70, borderRadius: 999, border: '5px solid #86683a' }} />
          <div style={{ width: 70, height: 70, borderRadius: 999, border: '5px solid #86683a', marginLeft: -24 }} />
        </div>
        <div style={{ marginTop: 36, fontSize: 92, letterSpacing: 2, display: 'flex' }}>
          <span>Vows</span>
          <span style={{ color: '#86683a', margin: '0 24px' }}>&amp;</span>
          <span>Venues</span>
        </div>
        <div style={{ marginTop: 18, width: 160, height: 2, background: '#86683a' }} />
        <div style={{ marginTop: 26, fontSize: 34, color: '#4f5e4c', letterSpacing: 6, textTransform: 'uppercase' }}>Wedding planning, made calm</div>
      </div>
    ),
    { width: 1200, height: 630 },
  )
}
