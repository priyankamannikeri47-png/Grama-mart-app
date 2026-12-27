import React, { useState, useEffect } from 'react';

interface GroceryImageProps {
  src: string;
  fallbackSrc: string;
  alt: string;
  className?: string;
}

export function GroceryImage({ src, fallbackSrc, alt, className = '' }: GroceryImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src || fallbackSrc);

  useEffect(() => {
    setCurrentSrc(src || fallbackSrc);
  }, [src, fallbackSrc]);

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => {
        if (currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        }
      }}
      className={className}
    />
  );
}
