import TopBar from '@/components/TopBar';
import Ticker from '@/components/Ticker';
import Hero from '@/components/Hero';
import SocialLinks from '@/components/SocialLinks';
import SupportLinks from '@/components/SupportLinks';
import ChannelStats from '@/components/ChannelStats';
import Masthead from '@/components/Masthead';
import CharacterIntro from '@/components/CharacterIntro';
import Preferences from '@/components/Preferences';
import Feed from '@/components/Feed';
import Vettalk from '@/components/Vettalk';
import GamingRoom from '@/components/GamingRoom';
import GalleryCF23 from '@/components/GalleryCF23';
import Footer from '@/components/Footer';
import PawBurst from '@/components/PawBurst';
import PawCursor from '@/components/PawCursor';
import BackToTop from '@/components/BackToTop';
import AnniversaryPopup from '@/components/AnniversaryPopup';
import { getLiveChannelStats, getChannelVideos } from '@/lib/youtube';

export default async function Home() {
  const [liveStats, videos] = await Promise.all([getLiveChannelStats(), getChannelVideos()]);
  // An empty API result falls back to the hand-kept lists in lib/data.js.
  const covers = videos?.covers?.length ? videos.covers : undefined;
  const vettalks = videos?.vettalks?.length ? videos.vettalks : undefined;

  return (
    <>
      <div className="pawlayer" aria-hidden="true" />
      <PawBurst />
      <PawCursor />
      <TopBar />
      <Hero />
      <Ticker />
      <div className="wrap">
        <main>
          <Masthead />
          <CharacterIntro />
          <Preferences />
          <ChannelStats liveStats={liveStats} />
          <Feed covers={covers} />
          <Vettalk episodes={vettalks} />
          <SupportLinks />
          <SocialLinks />
          <GamingRoom />
          <GalleryCF23 />
          {/* Merch CF23 teaser (formerly No. 09) taken down after the PO; to bring it back, restore <MerchTeaser /> here. */}
          {/* Karaoke room hidden for now; re-enable by restoring <KaraokeSection /> */}
        </main>
        <Footer />
      </div>
      <BackToTop />
      <AnniversaryPopup />
    </>
  );
}
