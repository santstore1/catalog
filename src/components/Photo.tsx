"use client";

import { useState } from "react";

/**
 * Фото товара. Если маленького превью (images/thumbs/...) нет — берёт большое фото,
 * если нет и его — не показывает ничего вместо значка сломанной картинки.
 */
export default function Photo({ src, full, alt = "", lazy = true, onMissing }: {
  src: string; full?: string; alt?: string; lazy?: boolean; onMissing?: () => void;
}) {
  const [url, setUrl] = useState(src);
  const [missing, setMissing] = useState(false);
  if (missing || !url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- статический сайт без сервера, next/image тут не оптимизирует
    <img
      src={url} alt={alt} loading={lazy ? "lazy" : undefined} decoding="async"
      onError={() => {
        if (full && url !== full) setUrl(full);
        else { setMissing(true); onMissing?.(); }
      }}
    />
  );
}
