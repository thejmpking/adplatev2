import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { BannerTemplate } from './BannerTemplate.tsx';
import { ClassicTemplate } from './ClassicTemplate.tsx';
import { ModernTemplate } from './ModernTemplate.tsx';
import type { Advertisement, GlobalSettings } from '../../types/index.ts';

interface AdStageProps {
  ad: Advertisement;
  settings: GlobalSettings;
  durationOverride?: number | null;
  replayKey?: number;
  paused?: boolean;
  interactive?: boolean;
  onComplete?: () => void;
}

export function AdStage({
  ad,
  settings,
  durationOverride,
  replayKey = 0,
  paused = false,
  interactive = false,
  onComplete,
}: AdStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const totalDuration = Math.max(4, durationOverride ?? ad.durationSeconds ?? 12);

  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const entranceDur = totalDuration >= 8 ? 1.8 : Number((totalDuration * 0.22).toFixed(2));
    const exitDur = totalDuration >= 8 ? 1.5 : Number((totalDuration * 0.18).toFixed(2));
    const holdDur = Math.max(1, Number((totalDuration - entranceDur - exitDur).toFixed(2)));

    const ctx = gsap.context(() => {
      const media = container.querySelectorAll('[data-gsap="media"]');
      const brand = container.querySelectorAll('[data-gsap="brand"]');
      const title = container.querySelectorAll('[data-gsap="title"]');
      const features = container.querySelectorAll('[data-gsap="features"] > *');
      const colors = container.querySelectorAll('[data-gsap="colors"]');
      const price = container.querySelectorAll('[data-gsap="price"]');
      const allParts = [media, brand, title, features, colors, price];

      const tl = gsap.timeline({
        paused,
        onComplete: () => {
          onCompleteRef.current?.();
        },
      });
      timelineRef.current = tl;

      if (prefersReduced) {
        tl.fromTo(container, { opacity: 0 }, { opacity: 1, duration: 0.3 })
          .to({}, { duration: Math.max(0.5, totalDuration - 0.6) })
          .to(container, { opacity: 0, duration: 0.3 });
        return;
      }

      const preset = ad.animationPreset || 'premium_motion';

      if (preset === 'smooth_fade') {
        tl.fromTo(
          container,
          { opacity: 0 },
          { opacity: 1, duration: entranceDur, ease: 'power2.out' }
        )
          .to({}, { duration: holdDur })
          .to(container, { opacity: 0, duration: exitDur, ease: 'power2.in' });
      } else if (preset === 'minimal_motion') {
        tl.fromTo(
          allParts,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: entranceDur * 0.85, stagger: 0.08, ease: 'power2.out' }
        )
          .to({}, { duration: holdDur + entranceDur * 0.15 })
          .to(container, { opacity: 0, duration: exitDur, ease: 'power1.in' });
      } else if (preset === 'slide_reveal') {
        tl.fromTo(
          media,
          { opacity: 0, x: -64 },
          { opacity: 1, x: 0, duration: entranceDur * 0.65, ease: 'power3.out' },
          0
        )
          .fromTo(
            [brand, title],
            { opacity: 0, x: 48 },
            { opacity: 1, x: 0, duration: entranceDur * 0.55, stagger: 0.12, ease: 'power3.out' },
            0.15
          )
          .fromTo(
            [features, colors, price],
            { opacity: 0, x: 36 },
            { opacity: 1, x: 0, duration: entranceDur * 0.5, stagger: 0.1, ease: 'power2.out' },
            0.35
          )
          .to({}, { duration: holdDur })
          .to(
            allParts,
            { opacity: 0, x: -24, duration: exitDur * 0.8, stagger: 0.04, ease: 'power2.in' },
            `+=${0}`
          );
      } else if (preset === 'zoom_focus') {
        tl.fromTo(
          media,
          { opacity: 0, scale: 0.88 },
          { opacity: 1, scale: 1, duration: entranceDur * 0.7, ease: 'power3.out' },
          0
        )
          .fromTo(
            [brand, title, features, colors, price],
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, duration: entranceDur * 0.6, stagger: 0.09, ease: 'power2.out' },
            0.2
          )
          .to(media, { scale: 1.03, duration: holdDur, ease: 'none' })
          .to(
            container,
            { opacity: 0, scale: 0.98, duration: exitDur, ease: 'power2.in' }
          );
      } else {
        // premium_motion: choreographed multi-stage reveal
        tl.fromTo(
          brand,
          { opacity: 0, y: -18 },
          { opacity: 1, y: 0, duration: entranceDur * 0.4, ease: 'power3.out' },
          0
        )
          .fromTo(
            media,
            { opacity: 0, scale: 0.94, y: 24 },
            { opacity: 1, scale: 1, y: 0, duration: entranceDur * 0.65, ease: 'power3.out' },
            0.1
          )
          .fromTo(
            title,
            { opacity: 0, y: 28 },
            { opacity: 1, y: 0, duration: entranceDur * 0.5, ease: 'power3.out' },
            0.22
          )
          .fromTo(
            features,
            { opacity: 0, y: 18 },
            { opacity: 1, y: 0, duration: entranceDur * 0.45, stagger: 0.09, ease: 'power2.out' },
            0.4
          )
          .fromTo(
            [colors, price],
            { opacity: 0, y: 22 },
            { opacity: 1, y: 0, duration: entranceDur * 0.45, stagger: 0.1, ease: 'power3.out' },
            0.65
          )
          .to({}, { duration: holdDur })
          .to(
            [brand, title, features, colors, price, media],
            { opacity: 0, y: -14, duration: exitDur * 0.85, stagger: 0.03, ease: 'power2.in' }
          );
      }
    }, stageRef);

    return () => {
      timelineRef.current?.kill();
      timelineRef.current = null;
      ctx.revert();
    };
  }, [ad.id, ad.template, ad.animationPreset, totalDuration, replayKey]);

  useEffect(() => {
    const tl = timelineRef.current;
    if (!tl) return;
    if (paused) {
      tl.pause();
    } else {
      tl.play();
    }
  }, [paused]);

  return (
    <div ref={stageRef} className="w-full h-full flex-1 overflow-hidden">
      {ad.template === 'banner' ? (
        <BannerTemplate ad={ad} settings={settings} interactive={interactive} />
      ) : ad.template === 'modern' ? (
        <ModernTemplate ad={ad} settings={settings} interactive={interactive} />
      ) : (
        <ClassicTemplate ad={ad} settings={settings} interactive={interactive} />
      )}
    </div>
  );
}
