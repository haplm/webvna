import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Database, Github, Home, Moon, Sun } from 'lucide-react';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Button } from '@astryxdesign/core/Button';
import { Theme } from '@astryxdesign/core/theme';
import { TopNav, TopNavHeading, TopNavItem } from '@astryxdesign/core/TopNav';
import { HStack } from '@astryxdesign/core/Stack';
import { defaultThemeSlug, themes } from '../astryx-themes';
import { MANUAL_SECTIONS } from './data/manual';
import { AntennasPage } from './pages/AntennasPage';
import { LandingPage } from './pages/LandingPage';
import { ManualContent, ManualSideNav } from './pages/ManualPage';

const APP_URL = 'https://app.webvna.app';
const GITHUB_URL = 'https://github.com/haplm/webvna';

type RouteState =
  | { page: 'home' }
  | { page: 'antennas'; slug: string | null }
  | { page: 'docs'; sectionId: string };

function parseRoute(pathname: string): RouteState {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/antennas') {
    return { page: 'antennas', slug: null };
  }
  if (clean.startsWith('/antennas/')) {
    return { page: 'antennas', slug: decodeURIComponent(clean.slice('/antennas/'.length)) };
  }
  if (clean === '/docs') {
    return { page: 'docs', sectionId: MANUAL_SECTIONS[0].id };
  }
  if (clean.startsWith('/docs/')) {
    const slug = clean.slice('/docs/'.length);
    const hit = MANUAL_SECTIONS.find((s) => s.id === slug);
    return { page: 'docs', sectionId: hit ? hit.id : MANUAL_SECTIONS[0].id };
  }
  return { page: 'home' };
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => parseRoute(window.location.pathname));
  const [mode, setMode] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('webvna_site_mode');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    let title = 'WebVNA — Browser Vector Network Analyzer & User Manual';
    let canonical = 'https://webvna.app/';
    if (route.page === 'antennas') {
      title = route.slug
        ? `${route.slug} — WebVNA Community Antenna Database`
        : 'Community Antenna Database — WebVNA';
      canonical = route.slug
        ? `https://webvna.app/antennas/${encodeURIComponent(route.slug)}`
        : 'https://webvna.app/antennas';
    } else if (route.page === 'docs') {
      const sec = MANUAL_SECTIONS.find((s) => s.id === route.sectionId);
      if (sec) {
        title = `${sec.shortTitle} — WebVNA User Manual`;
        canonical = `https://webvna.app/docs/${sec.id}`;
      }
    }
    document.title = title;
    const link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (link) link.href = canonical;
  }, [route]);

  const toggleMode = () => {
    setMode((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('webvna_site_mode', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const navigateHome = () => {
    window.history.pushState({}, '', '/');
    setRoute({ page: 'home' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateAntennas = (slug: string | null = null) => {
    const target = slug ? `/antennas/${encodeURIComponent(slug)}` : '/antennas';
    window.history.pushState({}, '', target);
    setRoute({ page: 'antennas', slug });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateDocs = (sectionId = MANUAL_SECTIONS[0].id) => {
    window.history.pushState({}, '', `/docs/${sectionId}`);
    setRoute({ page: 'docs', sectionId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const topNav = (
    <TopNav
      heading={
        <TopNavHeading
          logo={<img src="/icon.svg" alt="WebVNA" width={24} height={24} />}
          heading="WebVNA"
          headingHref="/"
        />
      }
      startContent={
        <>
          <TopNavItem
            label="Overview"
            href="/"
            icon={<Home size={15} />}
            isSelected={route.page === 'home'}
            onClick={(e) => {
              e.preventDefault();
              navigateHome();
            }}
          />
          <TopNavItem
            label="Antenna DB"
            href="/antennas"
            icon={<Database size={15} />}
            isSelected={route.page === 'antennas'}
            onClick={(e) => {
              e.preventDefault();
              navigateAntennas(null);
            }}
          />
          <TopNavItem
            label="User Manual"
            href="/docs/overview"
            icon={<BookOpen size={15} />}
            isSelected={route.page === 'docs'}
            onClick={(e) => {
              e.preventDefault();
              navigateDocs(route.page === 'docs' ? route.sectionId : 'overview');
            }}
          />
        </>
      }
      endContent={
        <HStack gap={2} align="center">
          <Button
            variant="ghost"
            size="sm"
            isIconOnly
            label="GitHub repository & issue tracker"
            icon={<Github size={16} />}
            href={GITHUB_URL}
          />
          <Button
            variant="ghost"
            size="sm"
            isIconOnly
            label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            icon={mode === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            onClick={toggleMode}
          />
          <Button
            variant="primary"
            size="sm"
            label="Launch App"
            href={APP_URL}
            endContent={<ArrowRight size={14} />}
          />
        </HStack>
      }
    />
  );

  return (
    <Theme theme={themes[defaultThemeSlug]} mode={mode}>
      {route.page === 'home' ? (
        <AppShell height="auto" variant="surface" topNav={topNav}>
          <LandingPage onOpenDocs={navigateDocs} onOpenAntennas={() => navigateAntennas(null)} />
        </AppShell>
      ) : route.page === 'antennas' ? (
        <AppShell height="auto" variant="surface" topNav={topNav}>
          <AntennasPage
            selectedSlug={route.slug}
            onSelectAntenna={(slug) => navigateAntennas(slug)}
          />
        </AppShell>
      ) : (
        <AppShell
          height="fill"
          variant="surface"
          topNav={topNav}
          sideNav={
            <ManualSideNav
              activeId={route.sectionId}
              onSelect={(id) => navigateDocs(id)}
            />
          }
        >
          <ManualContent
            activeId={route.sectionId}
            onSelect={(id) => navigateDocs(id)}
            onBackHome={navigateHome}
          />
        </AppShell>
      )}
    </Theme>
  );
}
