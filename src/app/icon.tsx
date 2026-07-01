import { ImageResponse } from 'next/og';

// Favicon / browser-tab icon (Next wires <link rel="icon"> automatically). The
// indigo-dot wordmark, compressed to a single "P" mark on the brand indigo.
// Edge runtime: @vercel/og renders natively there (avoids the node-build font-fetch).
export const runtime = 'edge';
export const size = { width: 32, height: 32 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#c2410c',
          borderRadius: 7,
          color: '#ffffff',
          fontSize: 22,
          fontWeight: 700,
        }}
      >
        P
      </div>
    ),
    { ...size },
  );
}
