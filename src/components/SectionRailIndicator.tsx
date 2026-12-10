import React, { useEffect, useState } from 'react';
import { soundEngine } from '../lib/sound';

export type PageSectionId = 'sky' | 'road' | 'guestbook' | 'journal';

interface SectionItem {
  id: PageSectionId;
  label: string;
  targetId: string;
}

const SECTIONS: readonly SectionItem[] = [
  { id: 'sky', label: 'Sky', targetId: 'section-sky' },
  { id: 'road', label: 'Road', targetId: 'section-road' },
  { id: 'guestbook', label: 'Guestbook', targetId: 'section-guestbook' },
  { id: 'journal', label: 'Journal', targetId: 'section-journal' },
];

export function SectionRailIndicator() {
  const [activeSection, setActiveSection] = useState<PageSectionId>('sky');

  useEffect(() => {
    let rafId: number | null = null;

    const updateActiveSection = () => {
      rafId = null;
      const scrollY = window.scrollY;
      const vh = window.innerHeight || 800;
      const docH = document.documentElement.scrollHeight || 0;

      if (scrollY < 100) {
        setActiveSection('sky');
        return;
      }

      if (docH > 0 && vh + scrollY >= docH - 64) {
        setActiveSection('journal');
        return;
      }

      const threshold = vh * 0.4;
      let current: PageSectionId = 'sky';

      for (const sec of SECTIONS) {
        const el = document.getElementById(sec.targetId);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= threshold) {
          current = sec.id;
        }
      }

      setActiveSection(current);
    };

    const onScrollOrResize = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateActiveSection);
    };

    updateActiveSection();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, []);

  const handleJump = (item: SectionItem) => {
    soundEngine.playPaperTap();
    if (item.id === 'sky') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(item.targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <nav
      aria-label="Page section indicator"
      className="fixed right-1.5 sm:right-3 top-1/2 -translate-y-1/2 z-30 pointer-events-auto bg-[#0a0a0a]/95 border border-white/25 px-1.5 py-1.5 shadow-[2px_3px_0_rgba(0,0,0,0.85)]"
    >
      <ul className="m-0 p-0 list-none flex flex-col items-end gap-0.5">
        {SECTIONS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <li key={item.id} className="w-full">
              <button
                type="button"
                onClick={() => handleJump(item)}
                aria-current={isActive ? 'location' : undefined}
                aria-label={`Jump to ${item.label} section`}
                title={item.label}
                className={`group w-full min-h-[40px] px-1.5 py-1 flex items-center justify-end gap-1.5 bg-transparent border-0 cursor-pointer transition-colors ${
                  isActive
                    ? 'text-[#facc15]'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <span
                  className={`font-type text-[9px] uppercase tracking-[0.12em] leading-none transition-opacity ${
                    isActive
                      ? 'font-bold text-[#facc15] opacity-100'
                      : 'hidden sm:inline opacity-85 group-hover:opacity-100 text-white'
                  }`}
                >
                  {item.label}
                </span>
                <span
                  aria-hidden="true"
                  className={`block transition-all duration-200 ${
                    isActive
                      ? 'w-4 h-[2.5px] bg-[#facc15] shadow-[0_0_8px_rgba(250,204,21,0.85)]'
                      : 'w-2 h-[1.5px] bg-white/45 group-hover:w-3 group-hover:bg-white'
                  }`}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
