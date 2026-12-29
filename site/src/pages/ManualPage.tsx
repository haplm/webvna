import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Cable,
  Filter,
  GitCompareArrows,
  GraduationCap,
  HelpCircle,
  Layers,
  Radio,
  Search,
  Usb,
  Wrench,
} from 'lucide-react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { Heading } from '@astryxdesign/core/Heading';
import { SideNav, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { MANUAL_SECTIONS, type ManualSection } from '../data/manual';

const APP_URL = 'https://app.webvna.app';

const MODE_DEEP_LINKS: Record<string, { label: string; href: string }> = {
  analyzer: { label: 'Open Analyzer', href: `${APP_URL}/analyzer` },
  tune: { label: 'Open Live Tune', href: `${APP_URL}/tune` },
  cable: { label: 'Open Cable & TDR', href: `${APP_URL}/cable` },
  filter: { label: 'Open Filter & Choke', href: `${APP_URL}/filter` },
  compare: { label: 'Open Compare', href: `${APP_URL}/compare` },
};

const SECTION_ICONS: Record<string, React.ReactNode> = {
  overview: <BookOpen size={16} />,
  connect: <Usb size={16} />,
  'rf-basics': <GraduationCap size={16} />,
  analyzer: <Activity size={16} />,
  tune: <Radio size={16} />,
  cable: <Cable size={16} />,
  filter: <Filter size={16} />,
  compare: <GitCompareArrows size={16} />,
  'rf-catalog': <Layers size={16} />,
  calibration: <Wrench size={16} />,
  faq: <HelpCircle size={16} />,
};

const GROUPS: ManualSection['group'][] = [
  'Getting Started',
  'Operating Modes',
  'RF Reference & Care',
];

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
      `${s.title} ${s.shortTitle} ${s.summary} ${s.keywords.join(' ')}`.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <SideNav
      topContent={
        <TextInput
          label="Search manual"
          isLabelHidden
          type="search"
          size="sm"
          placeholder="Search manual..."
          startIcon={<Search size={14} />}
          hasClear
          value={query}
          onChange={(val) => setQuery(val)}
        />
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
      {GROUPS.map((group) => {
        const items = filtered.filter((s) => s.group === group);
        if (!items.length) return null;
        return (
          <SideNavSection key={group} title={group}>
            {items.map((item) => (
              <SideNavItem
                key={item.id}
                label={item.shortTitle}
                icon={SECTION_ICONS[item.id]}
                isSelected={item.id === activeId}
                href={`/docs/${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onSelect(item.id);
                }}
              />
            ))}
          </SideNavSection>
        );
      })}
      {filtered.length === 0 && (
        <div style={{ padding: '12px 14px' }}>
          <Text type="supporting">No matching topics.</Text>
        </div>
      )}
    </SideNav>
  );
};

interface ManualContentProps {
  activeId: string;
  onSelect: (id: string) => void;
  onBackHome: () => void;
}

export const ManualContent: React.FC<ManualContentProps> = ({
  activeId,
  onSelect,
  onBackHome,
}) => {
  const articleRef = useRef<HTMLElement>(null);
  const idx = Math.max(
    0,
    MANUAL_SECTIONS.findIndex((s) => s.id === activeId)
  );
  const section = MANUAL_SECTIONS[idx];
  const prev = idx > 0 ? MANUAL_SECTIONS[idx - 1] : null;
  const next = idx < MANUAL_SECTIONS.length - 1 ? MANUAL_SECTIONS[idx + 1] : null;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    let el: HTMLElement | null = articleRef.current;
    while (el) {
      if (el.scrollTop > 0) el.scrollTop = 0;
      el = el.parentElement;
    }
  }, [activeId]);

  return (
    <article ref={articleRef} className="webvna-docs-article">
      <VStack gap={5}>
        <VStack gap={2}>
          <HStack gap={2} align="center" justify="between" wrap="wrap">
            <Badge variant="info" label={section.group} />
            <HStack gap={2} align="center">
              {MODE_DEEP_LINKS[section.id] && (
                <Button
                  variant="secondary"
                  size="sm"
                  label={MODE_DEEP_LINKS[section.id].label}
                  href={MODE_DEEP_LINKS[section.id].href}
                  endContent={<ArrowRight size={14} />}
                />
              )}
              <Button
                variant="ghost"
                size="sm"
                label="Back to Overview"
                icon={<ArrowLeft size={14} />}
                onClick={onBackHome}
              />
            </HStack>
          </HStack>
          <Heading level={1}>{section.title}</Heading>
          <Text type="large" color="secondary" display="block">
            {section.summary}
          </Text>
        </VStack>

        <Divider />

        <div>{section.render()}</div>

        <Divider />

        <HStack justify="between" align="center" wrap="wrap" gap={3}>
          <div>
            {prev && (
              <Button
                variant="secondary"
                size="sm"
                label={`Previous: ${prev.shortTitle}`}
                icon={<ArrowLeft size={14} />}
                onClick={() => onSelect(prev.id)}
              />
            )}
          </div>
          <div>
            {next && (
              <Button
                variant="primary"
                size="sm"
                label={`Next: ${next.shortTitle}`}
                endContent={<ArrowRight size={14} />}
                onClick={() => onSelect(next.id)}
              />
            )}
          </div>
        </HStack>
      </VStack>
    </article>
  );
};
