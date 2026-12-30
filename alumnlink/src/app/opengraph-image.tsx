/**
 * FILE: src/app/opengraph-image.tsx
 * PURPOSE: Default 1200x630 Open Graph / Twitter card image generated at build time by next/og.
 * TYPE: metadata route (image)
 * CALLED BY: Next.js metadata -> GET /opengraph-image (referenced from layout.tsx OG_IMAGE)
 * CALLS: next/og ImageResponse
 * EXPORTS: alt, size, contentType, default OpengraphImage()
 * CONTROL FLOW: static render -> PNG
 * SIZE: small
 */
import { ImageResponse } from 'next/og';

export const alt = 'AlumnLink — verified alumni network for Indian colleges';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          background: '#000a24',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 30, letterSpacing: 3, color: '#a5c8ff' }}>
          ALUMNLINK
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', fontSize: 68, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1.5 }}>
            Verified alumni network for Indian colleges
          </div>
          <div style={{ display: 'flex', fontSize: 30, color: '#c7d2fe' }}>
            Students · Alumni · Faculty · Placement officers
          </div>
        </div>
        <div style={{ display: 'flex', fontSize: 24, color: '#93c5fd' }}>
          Jobs · Events · Mentorship · Giving back
        </div>
      </div>
    ),
    { ...size },
  );
}
