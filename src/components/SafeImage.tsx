import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackTitle?: string;
  fallbackClassName?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  fallbackClassName = '',
  ...rest
}: SafeImageProps) {
  const [failedSource, setFailedSource] = useState<string>();

  if (!src || src === failedSource) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 text-slate-400 border border-slate-200/70 ${fallbackClassName || className}`}
        role="img"
        aria-label={alt || fallbackTitle || 'Media preview'}
      >
        <ImageOff className="w-6 h-6 mb-1.5 opacity-60" />
        {fallbackTitle && (
          <span className="text-xs font-medium text-slate-500 px-2 text-center truncate max-w-full">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailedSource(src)}
      className={className}
      {...rest}
    />
  );
}
