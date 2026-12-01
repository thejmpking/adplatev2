import React, { useEffect, useRef, useState } from 'react';

interface TVViewportScalerProps {
  children: React.ReactNode;
  className?: string;
}

export function TVViewportScaler({ children, className = '' }: TVViewportScalerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const sx = rect.width / 1920;
        const sy = rect.height / 1080;
        setScale(Math.min(sx, sy));
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    window.addEventListener('resize', updateScale);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`relative w-full aspect-video overflow-hidden flex items-center justify-center ${className}`}
    >
      <div
        style={{
          width: 1920,
          height: 1080,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
        }}
        className="shrink-0 relative overflow-hidden"
      >
        {children}
      </div>
    </div>
  );
}
