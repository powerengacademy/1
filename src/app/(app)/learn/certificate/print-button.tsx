'use client';

import { Button } from '@/components/ui';

/** Print / save-as-PDF the certificate. Client island — window.print is browser-only. */
export function CertificatePrintButton() {
  return (
    <Button variant="ghost" onClick={() => window.print()}>
      Print / save as PDF
    </Button>
  );
}
