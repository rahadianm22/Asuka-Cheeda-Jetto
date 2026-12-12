'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useLang } from './LanguageProvider';
import { isAnniversary } from '@/lib/anniversary';
import { confetti } from '@/lib/confetti';

const SEEN_KEY = 'jetto-anniv-seen';

// Anniversary surprise: opens once a day while the celebration is on (always with ?anniv=1).
export default function AnniversaryPopup() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!isAnniversary()) return;
    const forced = new URLSearchParams(window.location.search).get('anniv') === '1';
    const today = new Date().toDateString();
    try {
      if (!forced && window.localStorage.getItem(SEEN_KEY) === today) return;
      window.localStorage.setItem(SEEN_KEY, today);
    } catch {}
    const id = setTimeout(() => { setOpen(true); confetti({ count: 140 }); }, 900);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; };
  }, [open]);

  if (!open) return null;
  return (
    <div className="anv-overlay" role="dialog" aria-modal="true" aria-label={t('anvTitle')} onClick={() => setOpen(false)}>
      <div className="anv-card" onClick={(e) => e.stopPropagation()}>
        <button ref={closeRef} type="button" className="gcf-close" aria-label={t('anvClose')} onClick={() => setOpen(false)}>×</button>
        <img
          className="anv-art"
          src="/anniv/first-anniversary.webp"
          width={749}
          height={925}
          alt={t('anvArtAlt')}
          onClick={(e) => confetti({ x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight, count: 70 })}
        />
        <div className="anv-body">
          <span className="anv-kicker">12.12 · #OneYearJettogether</span>
          <h2>{t('anvTitle')}</h2>
          <p>{t('anvText')}</p>
          <div className="anv-actions">
            <Link href="/kamar" className="anv-primary" onClick={() => setOpen(false)}>{t('anvRoom')}</Link>
            <button type="button" className="anv-ghost" onClick={() => confetti({ x: 0.5, y: 0.7, count: 140 })}>{t('anvConfetti')}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
