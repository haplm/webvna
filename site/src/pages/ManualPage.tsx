import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  Cable,
  Check,
  CloudUpload,
  Copy,
  Database,
  Filter,
  GitCompareArrows,
  GraduationCap,
  HelpCircle,
  Layers,
  Radio,
  Search,
  Sparkles,
  Usb,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { Heading } from '@astryxdesign/core/Heading';
import { useClipboard, useMediaQuery } from '@astryxdesign/core/hooks';
import { Link } from '@astryxdesign/core/Link';
import { Outline, type OutlineItem } from '@astryxdesign/core/Outline';
import { SideNav, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { SITE_MCP_URL } from '../components/SiteAiHelpButton';
import { MANUAL_GROUPS, MANUAL_SECTIONS, type ManualGroup } from '../data/manual';
import { domToMarkdown } from '../utils/domToMarkdown';

const APP_URL = 'https://app.webvna.app';
const SITE_URL = 'https://webvna.app';

/** Reading column and the "on this page" rail beside it. */
const ARTICLE_WIDTH = 760;
const RAIL_WIDTH = 260;

const MODE_DEEP_LINKS: Record<string, { label: string; href: string }> = {
  analyzer: { label: 'Open Analyzer', href: `${APP_URL}/analyzer` },
  library: { label: 'Open Library', href: `${APP_URL}/library` },
  compare: { label: 'Open Compare', href: `${APP_URL}/compare` },
  tune: { label: 'Open Live Tune', href: `${APP_URL}/tune` },
  cable: { label: 'Open Cable & TDR', href: `${APP_URL}/cable` },
  filter: { label: 'Open Filter & Choke', href: `${APP_URL}/filter` },
};

const SECTION_ICONS: Record<string, LucideIcon> = {
  overview: BookOpen,
  connect: Usb,
  'rf-basics': GraduationCap,
  'realized-gain': Sparkles,
  analyzer: Activity,
  library: Database,
  compare: GitCompareArrows,
  tune: Radio,
  cable: Cable,
  filter: Filter,
  'rf-catalog': Layers,
  'community-db': CloudUpload,
  'ai-mcp': Bot,
  calibration: Wrench,
  faq: HelpCircle,
};

/** The two groups that belong to a product pillar carry its colour. */
const GROUP_PILLAR: Partial<Record<ManualGroup, { ink: string; text: 'db' | 'ai' }>> = {
  'Antenna Database': { ink: 'var(--webvna-db)', text: 'db' },
  'AI & Agents': { ink: 'var(--webvna-ai)', text: 'ai' },
};

/** Follow an in-site link without a page load, but leave new-tab clicks to the browser. */
function inSite(e: React.MouseEvent, go: () => void) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
    return;
  }
  e.preventDefault();
  go();
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

interface ManualSideNavProps {
  activeId: string;
  onSelect: (id: string) => void;
}

export const ManualSideNav: React.FC<ManualSideNavProps> = ({ activeId, onSelect }) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MANUAL_SECTIONS;
    return MANUAL_SECTIONS.filter((s) =>
      `${s.title} ${s.shortTitle} ${s.summary} ${s.keywords.join(' ')}`.toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <SideNav
      topContent={
        <VStack paddingInline={2}>
          <TextInput
            label="Search the manual"
            type="search"
            size="sm"
            placeholder="TDR, realized gain, MCP"
            startIcon={<Search size={14} />}
            hasClear
            value={query}
            onChange={(val) => setQuery(val)}
          />
        </VStack>
      }
      footer={
        <Button
          variant="primary"
          size="sm"
          width="100%"
          label={MODE_DEEP_LINKS[activeId]?.label ?? 'Launch WebVNA'}
          href={MODE_DEEP_LINKS[activeId]?.href ?? APP_URL}
          endContent={<ArrowRight size={14} />}
        />
      }
    >
      {MANUAL_GROUPS.map((group) => {
        const items = filtered.filter((s) => s.group === group);
        if (!items.length) return null;
        const ink = GROUP_PILLAR[group]?.ink;
        return (
          <SideNavSection key={group} title={group}>
            {items.map((item) => {
              const Icon = SECTION_ICONS[item.id] ?? BookOpen;
              return (
                <SideNavItem
                  key={item.id}
                  label={item.shortTitle}
                  icon={<Icon size={16} style={ink ? { color: ink } : undefined} />}
                  isSelected={item.id === activeId}
                  href={`/docs/${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onSelect(item.id);
                  }}
                />
              );
            })}
          </SideNavSection>
        );
      })}
      {filtered.length === 0 && (
        <VStack padding={3}>
          <Text type="supporting">No topic matches that search.</Text>
        </VStack>
      )}
    </SideNav>
  );
};

interface ManualContentProps {
  activeId: string;
  onSelect: (id: string) => void;
}

export const ManualContent: React.FC<ManualContentProps> = ({ activeId, onSelect }) => {
  const articleRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLElement>(null);
  const hasRail = useMediaQuery('(min-width: 1280px)');
  const [outline, setOutline] = useState<OutlineItem[]>([]);
  const [activeHeading, setActiveHeading] = useState<string | undefined>(undefined);
  const { copy, isCopied } = useClipboard({ announce: 'Page copied as Markdown' });

  const idx = Math.max(
    0,
    MANUAL_SECTIONS.findIndex((s) => s.id === activeId),
  );
  const section = MANUAL_SECTIONS[idx];
  const prev = idx > 0 ? MANUAL_SECTIONS[idx - 1] : null;
  const next = idx < MANUAL_SECTIONS.length - 1 ? MANUAL_SECTIONS[idx + 1] : null;
  const pillar = GROUP_PILLAR[section.group];
  const deepLink = MODE_DEEP_LINKS[section.id];

  // A new page starts at its top, whichever ancestor does the scrolling.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    let el: HTMLElement | null = articleRef.current;
    while (el) {
      if (el.scrollTop > 0) el.scrollTop = 0;
      el = el.parentElement;
    }
  }, [activeId]);

  // The page's H2s become the "on this page" list; each gets an id to scroll to.
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const seen = new Set<string>();
    const items: OutlineItem[] = [];
    body.querySelectorAll('h2').forEach((h2) => {
      const label = (h2.textContent ?? '').trim();
      if (!label) return;
      let id = `${activeId}-${slugify(label)}`;
      while (seen.has(id)) id = `${id}-2`;
      seen.add(id);
      h2.id = id;
      items.push({ id, label, level: 2 });
    });
    setOutline(items);
    setActiveHeading(items[0]?.id);
  }, [activeId]);

  const copyForAi = () => {
    const body = bodyRef.current;
    if (!body) return;
    const markdown = [
      `# ${section.title}`,
      section.summary,
      `Source: ${SITE_URL}/docs/${section.id} (WebVNA manual, ${section.group})`,
      domToMarkdown(body),
      `Live antenna data for this topic: connect to the WebVNA MCP server at ${SITE_MCP_URL} (no API key).`,
    ].join('\n\n');
    void copy(markdown);
  };

  return (
    <HStack gap={10} align="start" justify="center" paddingInline={6} paddingBlock={8}>
      <VStack as="article" ref={articleRef} gap={6} width="100%" maxWidth={ARTICLE_WIDTH}>
        <VStack gap={4}>
          <Text type="eyebrow" color={pillar?.text ?? 'muted'}>
            Manual / {section.group}
          </Text>
          <Heading level={1} type="display-3" textWrap="balance">
            {section.title}
          </Heading>
          <Text as="p" type="lead" color="secondary" textWrap="pretty">
            {section.summary}
          </Text>
          <HStack gap={3} align="center" wrap="wrap">
            <Button
              variant="primary"
              size="md"
              label={deepLink?.label ?? 'Launch WebVNA'}
              href={deepLink?.href ?? APP_URL}
              endContent={<ArrowRight size={16} />}
            />
            <Button
              variant="ai"
              size="md"
              label={isCopied ? 'Copied as Markdown' : 'Copy page for your AI'}
              icon={isCopied ? <Check size={16} /> : <Copy size={16} />}
              onClick={copyForAi}
            />
          </HStack>
        </VStack>

        <Divider />

        <VStack ref={bodyRef} gap={0}>
          {section.render()}
        </VStack>

        <Divider />

        <VStack gap={3}>
          {next && (
            <Card variant="panel" padding={5}>
              <HStack gap={4} justify="between" align="center" wrap="wrap">
                <VStack gap={1}>
                  <Text type="eyebrow" color="muted">
                    Next
                  </Text>
                  <Link
                    href={`/docs/${next.id}`}
                    type="point"
                    color="primary"
                    onClick={(e) => inSite(e, () => onSelect(next.id))}
                  >
                    {next.title}
                  </Link>
                </VStack>
                <Button
                  variant="secondary"
                  size="md"
                  isIconOnly
                  label={`Next: ${next.shortTitle}`}
                  icon={<ArrowRight size={16} />}
                  href={`/docs/${next.id}`}
                  onClick={(e) => inSite(e, () => onSelect(next.id))}
                />
              </HStack>
            </Card>
          )}
          {prev && (
            <HStack>
              <Button
                variant="ghost"
                size="sm"
                label={`Previous: ${prev.shortTitle}`}
                icon={<ArrowLeft size={14} />}
                href={`/docs/${prev.id}`}
                onClick={(e) => inSite(e, () => onSelect(prev.id))}
              />
            </HStack>
          )}
        </VStack>
      </VStack>

      {hasRail && (
        <VStack as="aside" gap={6} width={RAIL_WIDTH} className="webvna-docs-rail">
          {outline.length > 1 && (
            <VStack gap={2}>
              <Text type="eyebrow" color="muted">
                On this page
              </Text>
              <Outline
                key={activeId}
                label="On this page"
                density="compact"
                items={outline}
                activeId={activeHeading}
                onActiveIdChange={setActiveHeading}
              />
            </VStack>
          )}
          <Card variant="ai" padding={4}>
            <VStack gap={2}>
              <Text type="eyebrow" color="ai">
                Ask your AI instead
              </Text>
              <Text as="p" type="supporting" color="secondary">
                Connect your assistant to the public WebVNA MCP server. No API key.
              </Text>
              <Text type="mono-sm">{SITE_MCP_URL}</Text>
              <Link
                href="/docs/ai-mcp"
                type="supporting"
                weight="medium"
                onClick={(e) => inSite(e, () => onSelect('ai-mcp'))}
              >
                AI &amp; MCP guide
              </Link>
            </VStack>
          </Card>
        </VStack>
      )}
    </HStack>
  );
};
