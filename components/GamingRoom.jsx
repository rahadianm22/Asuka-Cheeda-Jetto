'use client';

import Link from 'next/link';
import { useLang } from './LanguageProvider';
import Reveal from './Reveal';
import SectionHead from './SectionHead';

// A real, explorable room instead of a screenshot: it is its own fullscreen page (/kamar)
// so the drag-to-orbit canvas never has to fight the fansite's own scroll.
export default function GamingRoom() {
  const { t } = useLang();

  return (
    <section className="room-teaser">
      <SectionHead no="08" title={t('roomTitle')} sub={t('roomSub')} />
      <Reveal y={30}>
        <Link href="/kamar" className="gcf-banner gcf-link room-banner">
          <img src="/kamar/room-banner-3.webp" width={2400} height={800} alt={t('roomBannerAlt')} loading="lazy" decoding="async" />
          <span className="gcf-cta" aria-hidden="true">
            <span className="merch-banner-pill">{t('roomCta')}</span>
          </span>
        </Link>
      </Reveal>
    </section>
  );
}
