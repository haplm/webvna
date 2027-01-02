/**
 * Turns a rendered manual page into Markdown, for "Copy page for your AI".
 *
 * Reads the live DOM rather than the React tree, so whatever the reader sees is
 * what the assistant gets: headings, paragraphs, lists, tables, code, links, and
 * the text alternative of screenshots and diagrams. Buttons are left out.
 */

const BLOCK_DISPLAY = /^(block|flex|grid|list-item|table|flow-root)$/;

function inlineText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(/\s+/g, ' ');
  if (!(node instanceof Element)) return '';

  const tag = node.tagName.toLowerCase();
  if (tag === 'button' || tag === 'script' || tag === 'style') return '';
  if (tag === 'br') return '\n';
  if (tag === 'img') {
    const alt = node.getAttribute('alt');
    return alt ? `[Image: ${alt}]` : '';
  }
  if (tag === 'svg') {
    const label = node.getAttribute('aria-label');
    return label ? `[Diagram: ${label}]` : '';
  }

  const inner = Array.from(node.childNodes).map(inlineText).join('');
  const text = inner.trim();
  if (!text) return inner;

  if (tag === 'code' || tag === 'kbd') return `\`${text}\``;
  if (tag === 'strong' || tag === 'b') return `**${text}**`;
  if (tag === 'em' || tag === 'i') return `*${text}*`;
  if (tag === 'a') {
    const href = (node as HTMLAnchorElement).href;
    return href ? `[${text}](${href})` : text;
  }
  return inner;
}

function tableToMarkdown(table: Element): string {
  const rows = Array.from(table.querySelectorAll('tr')).map((tr) =>
    Array.from(tr.querySelectorAll('th, td')).map((cell) =>
      // Lines stacked inside one cell are joined with a dash, since a cell is one line.
      blockToMarkdown(cell)
        .trim()
        .replace(/\s*\n+\s*/g, ' — ')
        .replace(/\|/g, '\\|'),
    ),
  );
  if (rows.length === 0) return '';
  const [head, ...body] = rows;
  const line = (cells: string[]) => `| ${cells.join(' | ')} |`;
  return [line(head), line(head.map(() => '---')), ...body.map(line)].join('\n');
}

function listToMarkdown(list: Element, depth: number): string {
  const ordered = list.tagName.toLowerCase() === 'ol';
  return Array.from(list.children)
    .filter((li) => li.tagName.toLowerCase() === 'li')
    .map((li, i) => {
      const own: string[] = [];
      const nested: string[] = [];
      li.childNodes.forEach((child) => {
        if (child instanceof Element && /^(ul|ol)$/i.test(child.tagName)) {
          nested.push(listToMarkdown(child, depth + 1));
        } else {
          own.push(inlineText(child));
        }
      });
      const marker = ordered ? `${i + 1}.` : '-';
      const text = own.join('').replace(/\s+/g, ' ').trim();
      return [`${'  '.repeat(depth)}${marker} ${text}`, ...nested].join('\n');
    })
    .join('\n');
}

/** A code block keeps its line breaks; its title bar becomes a line above the fence. */
function codeBlockToMarkdown(pre: HTMLElement): string {
  const header = pre.querySelector<HTMLElement>('[class*="code-block-header"]');
  const title = pre.querySelector('[class*="code-block-title"]')?.textContent?.trim();
  const language = pre.getAttribute('data-language') ?? '';
  let code = pre.innerText;
  const headerText = header?.innerText ?? '';
  if (headerText && code.startsWith(headerText)) code = code.slice(headerText.length);
  const fence = `\`\`\`${language}\n${code.trim()}\n\`\`\``;
  return `\n\n${title ? `${title}\n\n` : ''}${fence}\n\n`;
}

function blockToMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(/\s+/g, ' ');
  if (!(node instanceof Element)) return '';

  const tag = node.tagName.toLowerCase();
  if (tag === 'button' || tag === 'script' || tag === 'style') return '';

  const heading = /^h([1-6])$/.exec(tag);
  if (heading) return `\n\n${'#'.repeat(Number(heading[1]))} ${inlineText(node).trim()}\n\n`;
  if (tag === 'p') return `\n\n${inlineText(node).trim()}\n\n`;
  if (tag === 'ul' || tag === 'ol') return `\n\n${listToMarkdown(node, 0)}\n\n`;
  if (tag === 'pre') return codeBlockToMarkdown(node as HTMLElement);
  if (tag === 'table') return `\n\n${tableToMarkdown(node)}\n\n`;
  if (tag === 'img' || tag === 'svg') {
    const alt = inlineText(node);
    return alt ? `\n\n${alt}\n\n` : '';
  }

  const hasBlockChild = Array.from(node.children).some(
    (child) =>
      /^(h[1-6]|p|ul|ol|pre|table|div|section|figure|figcaption|article)$/i.test(child.tagName) ||
      BLOCK_DISPLAY.test(getComputedStyle(child).display),
  );
  const body = hasBlockChild
    ? Array.from(node.childNodes).map(blockToMarkdown).join('')
    : inlineText(node);

  return BLOCK_DISPLAY.test(getComputedStyle(node).display) ? `\n\n${body.trim()}\n\n` : body;
}

export function domToMarkdown(root: HTMLElement): string {
  return blockToMarkdown(root)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
