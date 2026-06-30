import { ImageResponse } from 'next/og';

// Default Open Graph / social share card (1200x630) for the whole site. A branded
// dark card so every share to LinkedIn / X / iMessage renders with the wordmark
// instead of a bare text link. Per-page OG images can override this file.
// Edge runtime: @vercel/og renders natively there (avoids the node-build font-fetch).
export const runtime = 'edge';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Power Engineer Pro — the clearest path to your power engineering ticket';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          background: '#0F172A',
          padding: '90px',
          color: '#ffffff',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 28 }}>
          <div style={{ width: 20, height: 20, borderRadius: 10, background: '#6366f1' }} />
          <div style={{ fontSize: 30, color: '#c7d2fe', fontWeight: 600, letterSpacing: 2 }}>
            POWER ENGINEER PRO
          </div>
        </div>
        <div style={{ fontSize: 66, fontWeight: 700, lineHeight: 1.08, maxWidth: 940 }}>
          The clearest path to your power engineering ticket.
        </div>
        <div style={{ fontSize: 30, color: '#94a3b8', marginTop: 30 }}>
          Adaptive instruction · 3,487 audited questions · access until you pass
        </div>
      </div>
    ),
    { ...size },
  );
}
