'use client';

import Image, { type ImageProps } from 'next/image';
import { useEffect, useState } from 'react';

const FALLBACK_IMAGE = '/images/product-placeholder.svg';

type ProductImageProps = Omit<ImageProps, 'src' | 'onError'> & {
  src?: string | null;
};

export function ProductImage({ src, ...props }: ProductImageProps) {
  const requestedSource = src?.trim() ? src : FALLBACK_IMAGE;
  const [failedSource, setFailedSource] = useState<string | null>(null);

  useEffect(() => {
    setFailedSource(null);
  }, [requestedSource]);

  const displaySource =
    failedSource === requestedSource ? FALLBACK_IMAGE : requestedSource;

  return (
    <Image
      {...props}
      src={displaySource}
      onError={() => {
        if (displaySource !== FALLBACK_IMAGE) {
          setFailedSource(requestedSource);
        }
      }}
    />
  );
}
