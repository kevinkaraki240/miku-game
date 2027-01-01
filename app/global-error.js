'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';

export default function GlobalError({ error, reset }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="vi">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: '4rem 1rem', textAlign: 'center' }}>
        <h1>{'\u0110\u00e3 x\u1ea3y ra l\u1ed7i'}</h1>
        <p>{'Vui l\u00f2ng th\u1eed l\u1ea1i sau \u00edt ph\u00fat.'}</p>
        <button type="button" onClick={() => reset()}>
          {'Th\u1eed l\u1ea1i'}
        </button>
      </body>
    </html>
  );
}