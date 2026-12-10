import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { soundEngine } from '../lib/sound';

const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#27✦§/?*';

interface SplitTextRevealProps {
  text: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div';
  staggerMs?: number;
  delayMs?: number;
  stepped?: boolean;
}

/**
 * Splits a headline or sentence into word groups with individual letters rising cleanly
 * one-by-one when scrolled into view (preserving exact words on wrap + accessible aria-label).
 */
export function SplitTextReveal({
  text,
  className = '',
  as: Tag = 'span',
  staggerMs = 26,
  delayMs = 0,
  stepped = false,
}: SplitTextRevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const prefersReduced = useReducedMotion();
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (prefersReduced) {
      setRevealed(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRevealed(true);
          obs.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -6% 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [prefersReduced]);

  const wordTokens = useMemo(() => {
    let runningIdx = 0;
    return text.split(' ').map((word, wIdx, arr) => {
      const chars = Array.from(word).map((char) => {
        const idx = runningIdx;
        runningIdx += 1;
        return { char, idx };
      });
      if (wIdx < arr.length - 1) {
        runningIdx += 1;
      }
      return { word, chars, hasTrailingSpace: wIdx < arr.length - 1 };
    });
  }, [text]);

  if (prefersReduced) {
    return <Tag className={className}>{text}</Tag>;
  }

  return (
    <Tag
      ref={ref as React.RefObject<never>}
      aria-label={text}
      className={className}
    >
      {wordTokens.map((token, wIdx) => (
        <React.Fragment key={`${token.word}-${wIdx}`}>
          <span
            aria-hidden="true"
            className="inline-block whitespace-nowrap"
          >
            {token.chars.map(({ char, idx }) => {
              const charDelay = Math.min(idx * staggerMs + delayMs, 420);
              return (
                <span
                  key={`${char}-${idx}`}
                  className="inline-block will-change-transform"
                  style={{
                    opacity: revealed ? 1 : 0,
                    transform: revealed
                      ? 'translate3d(0, 0, 0)'
                      : 'translate3d(0, 0.42em, 0)',
                    transitionProperty: 'opacity, transform',
                    transitionDuration: stepped ? '320ms' : '380ms',
                    transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
                    transitionDelay: `${charDelay}ms`,
                  }}
                >
                  {char}
                </span>
              );
            })}
          </span>
          {token.hasTrailingSpace && <span aria-hidden="true"> </span>}
        </React.Fragment>
      ))}
    </Tag>
  );
}

interface ScrambleTextRevealProps {
  text: string;
  className?: string;
  durationMs?: number;
  interactive?: boolean;
  soundOnTap?: boolean;
}

/**
 * Shuffles typographic glyphs from left to right into the final string on viewport entry,
 * with optional interactive tap/hover re-scramble and crisp mechanical tick sound.
 */
export function ScrambleTextReveal({
  text,
  className = '',
  durationMs = 680,
  interactive = false,
  soundOnTap = true,
}: ScrambleTextRevealProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(text);
  const hasPlayedRef = useRef(false);
  const rafRef = useRef<number>(0);

  const runScramble = useCallback(
    (playAudio = false) => {
      if (prefersReduced || !text) {
        setDisplay(text);
        return;
      }
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
      }
      if (playAudio) {
        soundEngine.playScrambleTick();
      }
      const started = performance.now();
      const length = text.length;

      const step = (now: number) => {
        const progress = Math.min(1, (now - started) / durationMs);
        const lockedCount = Math.floor(progress * length);
        let out = '';
        for (let i = 0; i < length; i += 1) {
          const ch = text[i];
          if (ch === ' ' || ch === '·' || ch === '—' || ch === '\n') {
            out += ch;
          } else if (i < lockedCount || progress >= 1) {
            out += ch;
          } else {
            const gIdx =
              (Math.floor(now / 36) + i * 7) % SCRAMBLE_GLYPHS.length;
            out += SCRAMBLE_GLYPHS[gIdx];
          }
        }
        setDisplay(out);
        if (progress < 1) {
          rafRef.current = window.requestAnimationFrame(step);
        }
      };

      rafRef.current = window.requestAnimationFrame(step);
    },
    [text, durationMs, prefersReduced]
  );

  useEffect(() => {
    setDisplay(text);
    hasPlayedRef.current = false;
    const el = ref.current;
    if (!el || prefersReduced || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !hasPlayedRef.current) {
          hasPlayedRef.current = true;
          runScramble(false);
          obs.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [text, prefersReduced, runScramble]);

  return (
    <span
      ref={ref}
      aria-label={text}
      onClick={
        interactive
          ? () => runScramble(soundOnTap)
          : undefined
      }
      onMouseEnter={interactive ? () => runScramble(false) : undefined}
      className={`${interactive ? 'cursor-pointer select-none' : ''} ${className}`}
    >
      <span aria-hidden="true">{display}</span>
    </span>
  );
}
