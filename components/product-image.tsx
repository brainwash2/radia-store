'use client';

import Image, { type ImageProps } from 'next/image';
import { useState } from 'react';

const FALLBACK_IMAGE = '/images/product-placeholder.svg';

type ProductImageProps = Omit<ImageProps, 'src' | 'onError'> & {
  src?: string | null;
};

export function ProductImage({ src, ...props }: ProductImageProps) {
  const requestedSource = src?.trim() ? src : FALLBACK_IMAGE;
  const [failure, setFailure] = useState<{ source: string; failed: boolean }>({
    source: requestedSource,
    failed: false,
  });
  const hasFailed = failure.source === requestedSource && failure.failed;
  const displaySource = hasFailed ? FALLBACK_IMAGE : requestedSource;

  return (
    <Image
      {...props}
      src={displaySource}
      onError={() => {
        if (displaySource !== FALLBACK_IMAGE) {
          setFailure({ source: requestedSource, failed: true });
        }
      }}
    />
  );
}
