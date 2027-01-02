import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bot, Check, ChevronDown, ChevronRight, Copy, Sparkles, X } from 'lucide-react';

export const WEBVNA_MCP_URL = 'https://api.webvna.app/mcp';

export const WEBVNA_MCP_CONFIG_JSON = `{
  "mcpServers": {
    "webvna": {
      "url": "https://api.webvna.app/mcp"
    }
  }
}`;

export interface AiPromptOption {
  id: string;
  label: string;
  description?: string;
  prompt: string;
  mcpTools?: string[];
}

export interface AiHelpTriggerProps {
  title: string;
  summary: string;
  prompt?: string;
  prompts?: AiPromptOption[];
  mcpTools?: string[];
  howItWorks?: string[];
  buttonLabel?: string;
  iconOnly?: boolean;
  size?: 'xs' | 'sm';
  tooltipAlign?: 'left' | 'right';
  className?: string;
}

export const AiHelpTrigger: React.FC<AiHelpTriggerProps> = ({
  title,
  summary,
  prompt,
  prompts,
  buttonLabel = 'Ask AI',
  iconOnly = false,
  size = 'xs',
  tooltipAlign = 'right',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [activeOptionId, setActiveOptionId] = useState<string>(prompts?.[0]?.id ?? 'default');
  const [copiedKey, setCopiedKey] = useState<'prompt' | 'url' | 'config' | null>(null);
  const [showManual, setShowManual] = useState(false);

  useEffect(() => {
    if (prompts?.length && !prompts.some((p) => p.id === activeOptionId)) {
      setActiveOptionId(prompts[0].id);
    }
  }, [prompts, activeOptionId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const activeOption = prompts?.find((p) => p.id === activeOptionId) ?? prompts?.[0];
  const activePrompt = activeOption?.prompt ?? prompt ?? '';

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

  const btnSizing = iconOnly
    ? size === 'sm'
      ? 'p-1.5'
      : 'p-1'
    : size === 'sm'
      ? 'px-2.5 py-1.5 text-xs'
      : 'px-2 py-1 text-[11px]';

  return (
    <div
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setHovered(false);
          setOpen(true);
        }}
        aria-label={title}
        className={`inline-flex items-center gap-1 rounded-lg border border-purple-500/40 bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-300 font-semibold transition-colors cursor-pointer shrink-0 ${btnSizing}`}
      >
        <Sparkles className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
        {!iconOnly && <span>{buttonLabel}</span>}
      </button>

      {/* Lightweight Hover Overlay */}
      {hovered && !open && (
        <div
          role="tooltip"
          className={`pointer-events-none absolute top-full mt-2 z-50 w-64 rounded-xl border border-purple-500/40 bg-slate-950/95 text-slate-100 p-3 shadow-2xl backdrop-blur-md ${
            tooltipAlign === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-purple-300 mb-1">
            <Bot className="w-3.5 h-3.5" />
            <span>AI-Agent Friendly</span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-300">{summary}</p>
          <div className="mt-1.5 text-[10px] text-purple-300 font-medium">
            Click to copy a 1-paste prompt →
          </div>
        </div>
      )}

      {/* Simple 1-Paste Prompt Modal */}
      {open &&
        createPortal(
          <div
            onClick={() => setOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden my-auto"
            >
              {/* Header */}
              <div className="px-5 py-4 border-b border-slate-800 flex items-start justify-between gap-3 bg-gradient-to-r from-purple-500/10 via-sky-500/5 to-transparent">
                <div className="flex items-start gap-2.5">
                  <div className="p-2 rounded-xl bg-purple-500/20 border border-purple-500/30 text-purple-300 shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">{title}</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Just paste into Claude, Cursor, ChatGPT, or Antigravity — your AI connects to
                      WebVNA automatically and guides you.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                  aria-label="Close AI helper"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                {/* Optional quick-pick pills */}
                {prompts && prompts.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {prompts.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setActiveOptionId(opt.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          opt.id === activeOption?.id
                            ? 'bg-purple-600 text-white border-purple-500'
                            : 'bg-slate-800/70 text-slate-300 border-slate-700 hover:border-purple-500/50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Ready-to-Paste Prompt */}
                <div className="space-y-2.5">
                  <pre className="p-3.5 rounded-xl border border-slate-800 bg-slate-950 text-xs leading-relaxed font-mono text-slate-200 whitespace-pre-wrap max-h-60 overflow-y-auto select-all">
                    {activePrompt}
                  </pre>

                  <button
                    type="button"
                    onClick={() => void copyText(activePrompt, 'prompt')}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    {copiedKey === 'prompt' ? (
                      <>
                        <Check className="w-4 h-4" />
                        Copied — paste into your AI chat!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Copy Prompt for Your AI
                      </>
                    )}
                  </button>
                </div>

                {/* Collapsible Manual Setup (tucked away for power users) */}
                <div className="pt-2 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setShowManual((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    {showManual ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    <span>Manual MCP setup (advanced · no API key)</span>
                  </button>

                  {showManual && (
                    <div className="mt-2.5 p-3 rounded-xl border border-slate-800 bg-slate-950/80 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <code className="text-[11px] font-mono text-sky-300">{WEBVNA_MCP_URL}</code>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void copyText(WEBVNA_MCP_URL, 'url')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
                          >
                            {copiedKey === 'url' ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedKey === 'url' ? 'Copied' : 'URL'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void copyText(WEBVNA_MCP_CONFIG_JSON, 'config')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-[11px] text-sky-200 cursor-pointer"
                          >
                            {copiedKey === 'config' ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedKey === 'config' ? 'Copied' : 'JSON'}
                          </button>
                        </div>
                      </div>
                      <pre className="p-2 rounded-lg bg-black/40 text-[11px] font-mono text-sky-200 overflow-x-auto">
                        {WEBVNA_MCP_CONFIG_JSON}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
