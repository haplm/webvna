import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bot, Check, ChevronDown, ChevronRight, Copy, Sparkles, X } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { Code } from '@astryxdesign/core/Code';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';

export const SITE_MCP_URL = 'https://api.webvna.app/mcp';

export const SITE_MCP_CONFIG_JSON = `{
  "mcpServers": {
    "webvna": {
      "url": "https://api.webvna.app/mcp"
    }
  }
}`;

export interface SiteAiPromptOption {
  id: string;
  label: string;
  description?: string;
  prompt: string;
  mcpTools?: string[];
}

export interface SiteAiHelpButtonProps {
  title: string;
  summary: string;
  prompt?: string;
  prompts?: SiteAiPromptOption[];
  mcpTools?: string[];
  buttonLabel?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'secondary' | 'ghost' | 'primary';
}

export const SiteAiHelpButton: React.FC<SiteAiHelpButtonProps> = ({
  title,
  summary,
  prompt,
  prompts,
  buttonLabel = 'Ask AI',
  size = 'sm',
  variant = 'secondary',
}) => {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [activeId, setActiveId] = useState<string>(prompts?.[0]?.id ?? 'default');
  const [copiedKey, setCopiedKey] = useState<'prompt' | 'url' | 'config' | null>(null);
  const [showManual, setShowManual] = useState(false);

  useEffect(() => {
    if (prompts?.length && !prompts.some((p) => p.id === activeId)) {
      setActiveId(prompts[0].id);
    }
  }, [prompts, activeId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const activeOpt = prompts?.find((p) => p.id === activeId) ?? prompts?.[0];
  const activePrompt = activeOpt?.prompt ?? prompt ?? '';

  const copyText = async (text: string, key: 'prompt' | 'url' | 'config') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopiedKey(key);
        setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  return (
    <div
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <Button
        variant={variant}
        size={size}
        label={buttonLabel}
        icon={<Sparkles size={14} />}
        onClick={() => {
          setHovered(false);
          setOpen(true);
        }}
      />

      {hovered && !open && (
        <div
          role="tooltip"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            zIndex: 80,
            width: 270,
            padding: 12,
            borderRadius: 12,
            border: '1px solid rgba(168, 85, 247, 0.45)',
            background: 'rgba(9, 14, 26, 0.96)',
            boxShadow: '0 16px 40px rgba(0,0,0,0.6)',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              fontWeight: 700,
              color: '#d8b4fe',
              marginBottom: 4,
            }}
          >
            <Bot size={14} />
            <span>AI-Agent Friendly</span>
          </div>
          <div style={{ fontSize: 11.5, lineHeight: 1.45, color: '#cbd5e1' }}>{summary}</div>
          <div style={{ marginTop: 6, fontSize: 10.5, color: '#c084fc', fontWeight: 600 }}>
            Click to copy a 1-paste prompt →
          </div>
        </div>
      )}

      {open &&
        createPortal(
          <div
            onClick={() => setOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 1100,
              background: 'rgba(2, 6, 23, 0.85)',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: 620,
                maxHeight: '88vh',
                overflowY: 'auto',
                borderRadius: 16,
                border: '1px solid rgba(148,163,184,0.28)',
                background: '#0b1120',
                padding: 20,
                boxShadow: '0 24px 64px rgba(0,0,0,0.65)',
              }}
            >
              <VStack gap={4}>
                <HStack justify="between" align="start" gap={3}>
                  <HStack gap={2} align="start">
                    <div
                      style={{
                        padding: 8,
                        borderRadius: 10,
                        background: 'rgba(168,85,247,0.16)',
                        border: '1px solid rgba(168,85,247,0.35)',
                        color: '#d8b4fe',
                        display: 'inline-flex',
                      }}
                    >
                      <Bot size={18} />
                    </div>
                    <VStack gap={0}>
                      <Heading level={3}>{title}</Heading>
                      <Text type="supporting" color="secondary">
                        Just paste into Claude, Cursor, ChatGPT, or Antigravity — your AI connects
                        to WebVNA automatically and walks you through it.
                      </Text>
                    </VStack>
                  </HStack>
                  <Button
                    variant="ghost"
                    size="sm"
                    isIconOnly
                    label="Close AI helper"
                    icon={<X size={16} />}
                    onClick={() => setOpen(false)}
                  />
                </HStack>

                {prompts && prompts.length > 1 && (
                  <HStack gap={2} wrap="wrap">
                    {prompts.map((opt) => (
                      <Button
                        key={opt.id}
                        variant={opt.id === activeOpt?.id ? 'primary' : 'ghost'}
                        size="sm"
                        label={opt.label}
                        onClick={() => setActiveId(opt.id)}
                      />
                    ))}
                  </HStack>
                )}

                <VStack gap={3}>
                  <pre
                    style={{
                      margin: 0,
                      padding: 14,
                      borderRadius: 12,
                      border: '1px solid rgba(148,163,184,0.2)',
                      background: '#050811',
                      color: '#e2e8f0',
                      fontSize: 12.5,
                      lineHeight: 1.55,
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      whiteSpace: 'pre-wrap',
                      maxHeight: 240,
                      overflowY: 'auto',
                    }}
                  >
                    {activePrompt}
                  </pre>

                  <Button
                    variant="primary"
                    size="md"
                    width="100%"
                    label={
                      copiedKey === 'prompt'
                        ? 'Copied — paste into your AI chat!'
                        : 'Copy Prompt for Your AI'
                    }
                    icon={copiedKey === 'prompt' ? <Check size={15} /> : <Copy size={15} />}
                    onClick={() => void copyText(activePrompt, 'prompt')}
                  />
                </VStack>

                {/* Tucked-away manual MCP setup */}
                <div style={{ borderTop: '1px solid rgba(148,163,184,0.16)', paddingTop: 10 }}>
                  <button
                    type="button"
                    onClick={() => setShowManual((v) => !v)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      color: '#94a3b8',
                      fontSize: 11.5,
                      cursor: 'pointer',
                    }}
                  >
                    {showManual ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    <span>Manual MCP setup (advanced · no API key)</span>
                  </button>

                  {showManual && (
                    <div
                      style={{
                        marginTop: 10,
                        borderRadius: 10,
                        border: '1px solid rgba(56,189,248,0.25)',
                        background: 'rgba(14,165,233,0.05)',
                        padding: 10,
                      }}
                    >
                      <VStack gap={2}>
                        <HStack justify="between" align="center" wrap="wrap" gap={2}>
                          <Code>{SITE_MCP_URL}</Code>
                          <HStack gap={1}>
                            <Button
                              variant="ghost"
                              size="sm"
                              label={copiedKey === 'url' ? 'Copied' : 'URL'}
                              icon={copiedKey === 'url' ? <Check size={12} /> : <Copy size={12} />}
                              onClick={() => void copyText(SITE_MCP_URL, 'url')}
                            />
                            <Button
                              variant="secondary"
                              size="sm"
                              label={copiedKey === 'config' ? 'Copied' : 'JSON'}
                              icon={
                                copiedKey === 'config' ? <Check size={12} /> : <Copy size={12} />
                              }
                              onClick={() => void copyText(SITE_MCP_CONFIG_JSON, 'config')}
                            />
                          </HStack>
                        </HStack>
                        <pre
                          style={{
                            margin: 0,
                            padding: 8,
                            borderRadius: 8,
                            background: '#050811',
                            color: '#bae6fd',
                            fontSize: 11.5,
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            overflowX: 'auto',
                          }}
                        >
                          {SITE_MCP_CONFIG_JSON}
                        </pre>
                      </VStack>
                    </div>
                  )}
                </div>
              </VStack>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
