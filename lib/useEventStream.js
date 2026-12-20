'use client';

import { useEffect, useRef } from 'react';

// Nghe SSE; gọi onChange khi dữ liệu khác lần trước (kể cả sau khi tự nối lại).
// Truyền url = null để không mở kết nối.
export function useEventStream(url, onChange) {
  const cb = useRef(onChange);

  useEffect(() => {
    cb.current = onChange;
  });

  useEffect(() => {
    if (!url || typeof EventSource === 'undefined') return;
    let last;
    const es = new EventSource(url);
    const handle = (e) => {
      if (e.data === last) return;
      last = e.data;
      try {
        cb.current?.(JSON.parse(e.data));
      } catch {}
    };
    es.addEventListener('init', handle);
    es.addEventListener('change', handle);
    return () => es.close();
  }, [url]);
}