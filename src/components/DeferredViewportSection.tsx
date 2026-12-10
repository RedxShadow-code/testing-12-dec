import React, { Suspense, useEffect, useRef, useState } from 'react';

interface DeferredViewportSectionProps {
  children: React.ReactNode;
  minHeight?: number;
  rootMargin?: string;
  forceMount?: boolean;
  fallback?: React.ReactNode;
}

export function DeferredViewportSection({
  children,
  minHeight = 260,
  rootMargin = '650px 0px',
  forceMount = false,
  fallback,
}: DeferredViewportSectionProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [shouldRender, setShouldRender] = useState<boolean>(forceMount);

  useEffect(() => {
    if (forceMount) {
      setShouldRender(true);
    }
  }, [forceMount]);

  useEffect(() => {
    if (shouldRender) return;
    const node = hostRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShouldRender(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShouldRender(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin }
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, [shouldRender, rootMargin]);

  if (shouldRender) {
    return (
      <Suspense
        fallback={
          fallback ?? (
            <div style={{ minHeight }} aria-hidden="true" />
          )
        }
      >
        {children}
      </Suspense>
    );
  }

  return <div ref={hostRef} style={{ minHeight }} aria-hidden="true" />;
}
