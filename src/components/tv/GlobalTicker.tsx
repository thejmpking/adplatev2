import React, { useEffect, useMemo, useRef } from 'react';
import type { GlobalSettings, TickerMessage } from '../../types/index.ts';

interface GlobalTickerProps {
  settings: GlobalSettings;
  messages: TickerMessage[];
  height?: number;
}

export const GlobalTicker = React.memo(function GlobalTicker({
  settings,
  messages,
  height = 76,
}: GlobalTickerProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const segmentRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);

  const enabledMessages = useMemo(
    () => messages.filter((m) => m.isEnabled && m.text.trim().length > 0),
    [messages]
  );

  const tickerText = useMemo(() => {
    if (enabledMessages.length === 0) return '';
    const sep = settings.tickerSeparator || ' | ';
    return enabledMessages.map((m) => m.text.trim()).join(sep) + sep;
  }, [enabledMessages, settings.tickerSeparator]);

  useEffect(() => {
    if (!settings.tickerEnabled || !tickerText) return;

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const segmentEl = segmentRef.current;
      const trackEl = trackRef.current;
      if (segmentEl && trackEl) {
        const segmentWidth = segmentEl.offsetWidth;
        if (segmentWidth > 0) {
          const speed = Math.max(20, settings.tickerSpeed || 65);
          if (settings.tickerDirection === 'right') {
            offsetRef.current += speed * dt;
            if (offsetRef.current >= 0) {
              offsetRef.current -= segmentWidth;
            }
          } else {
            offsetRef.current -= speed * dt;
            if (offsetRef.current <= -segmentWidth) {
              offsetRef.current += segmentWidth;
            }
          }
          trackEl.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
        }
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [settings.tickerEnabled, settings.tickerDirection, settings.tickerSpeed, tickerText]);

  if (!settings.tickerEnabled || !tickerText) {
    return null;
  }

  return (
    <div
      style={{
        height,
        backgroundColor: settings.tickerBgColor,
        color: settings.tickerTextColor,
        fontSize: `${settings.tickerFontSize * 1.4}px`,
      }}
      className="w-full overflow-hidden flex items-center shrink-0 border-t border-white/10 select-none z-30"
    >
      <div
        ref={trackRef}
        className="flex items-center whitespace-nowrap will-change-transform font-display font-semibold tracking-wide"
      >
        <div ref={segmentRef} className="flex items-center whitespace-nowrap pr-2">
          <span>{tickerText}</span>
          <span>{tickerText}</span>
        </div>
        <div className="flex items-center whitespace-nowrap pr-2" aria-hidden="true">
          <span>{tickerText}</span>
          <span>{tickerText}</span>
        </div>
      </div>
    </div>
  );
});
