function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeLinkUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001f]/.test(trimmed)) {
    return null;
  }
  if (trimmed.startsWith('/')) {
    if (/^\/[\\/\s]/.test(trimmed)) {
      return null;
    }
    try {
      const parsed = new URL(trimmed, 'https://local.invalid');
      return parsed.origin === 'https://local.invalid'
        ? `${parsed.pathname}${parsed.search}${parsed.hash}`
        : null;
    } catch {
      return null;
    }
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

function sanitizeHttpsImageUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\s"'<>]/.test(trimmed)) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

const STANDALONE_IMAGE_REGEX = /^!\[([^\]]*)\]\((.+)\)$/;
const FENCE_OPEN_REGEX = /^```(.*)$/;
const SAFE_LANG_REGEX = /^[a-zA-Z0-9_-]+$/;

function formatInline(escapedText: string): string {
  const tokens: string[] = [];
  const stash = (html: string): string => {
    const index = tokens.length;
    tokens.push(html);
    return `\u0000TOK${index}\u0000`;
  };

  let text = escapedText.replace(/`([^`]+)`/g, (_match, code: string) =>
    stash(`<code>${code}</code>`),
  );

  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label: string, rawHref: string) => {
    const unescapedHref = rawHref
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
    const safeHref = sanitizeLinkUrl(unescapedHref);
    if (!safeHref) {
      return label;
    }
    const isExternal = safeHref.startsWith('http://') || safeHref.startsWith('https://');
    const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return stash(`<a href="${escapeHtml(safeHref)}"${attrs}>${label}</a>`);
  });

  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  return text.replace(/\u0000TOK(\d+)\u0000/g, (_match, idx: string) => tokens[Number(idx)] ?? '');
}

export function renderMarkdownToSafeHtml(markdown: string): string {
  const normalized = (markdown ?? '')
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .trim();
  if (!normalized) {
    return '';
  }

  const lines = normalized.split('\n');
  const htmlParts: string[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      index++;
      continue;
    }

    const fenceMatch = FENCE_OPEN_REGEX.exec(trimmed);
    if (fenceMatch) {
      const rawLang = fenceMatch[1].trim().split(/\s+/)[0] ?? '';
      const lang = SAFE_LANG_REGEX.test(rawLang) ? rawLang : '';
      const codeLines: string[] = [];
      index++;
      while (index < lines.length && !/^```\s*$/.test(lines[index].trim())) {
        codeLines.push(lines[index]);
        index++;
      }
      if (index < lines.length) {
        index++;
      }
      const langClass = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      htmlParts.push(`<pre><code${langClass}>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    const imageMatch = STANDALONE_IMAGE_REGEX.exec(trimmed);
    if (imageMatch) {
      const rawAlt = imageMatch[1].trim();
      const safeSrc = sanitizeHttpsImageUrl(imageMatch[2]);
      if (safeSrc) {
        const escapedAlt = escapeHtml(rawAlt);
        const caption = escapedAlt ? `<figcaption>${escapedAlt}</figcaption>` : '';
        htmlParts.push(
          `<figure class="md-figure"><img src="${escapeHtml(safeSrc)}" alt="${escapedAlt}">${caption}</figure>`,
        );
      } else if (rawAlt) {
        htmlParts.push(`<p>${escapeHtml(rawAlt)}</p>`);
      }
      index++;
      continue;
    }

    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = formatInline(escapeHtml(headingMatch[2].trim()));
      htmlParts.push(`<h${level}>${content}</h${level}>`);
      index++;
      continue;
    }

    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index].trim())) {
        quoteLines.push(formatInline(escapeHtml(lines[index].trim().replace(/^>\s?/, ''))));
        index++;
      }
      htmlParts.push(`<blockquote><p>${quoteLines.join('<br>')}</p></blockquote>`);
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (index < lines.length && /^[-*]\s+/.test(lines[index].trim())) {
        const itemText = lines[index].trim().replace(/^[-*]\s+/, '');
        items.push(`<li>${formatInline(escapeHtml(itemText))}</li>`);
        index++;
      }
      htmlParts.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (index < lines.length && /^\d+\.\s+/.test(lines[index].trim())) {
        const itemText = lines[index].trim().replace(/^\d+\.\s+/, '');
        items.push(`<li>${formatInline(escapeHtml(itemText))}</li>`);
        index++;
      }
      htmlParts.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    const paraLines: string[] = [];
    const startIndex = index;
    while (index < lines.length) {
      const nextTrimmed = lines[index].trim();
      if (
        !nextTrimmed ||
        FENCE_OPEN_REGEX.test(nextTrimmed) ||
        STANDALONE_IMAGE_REGEX.test(nextTrimmed) ||
        /^#{1,3}\s+/.test(nextTrimmed) ||
        /^>\s?/.test(nextTrimmed) ||
        /^[-*]\s+/.test(nextTrimmed) ||
        /^\d+\.\s+/.test(nextTrimmed)
      ) {
        break;
      }
      paraLines.push(formatInline(escapeHtml(nextTrimmed)));
      index++;
    }
    if (index === startIndex) {
      paraLines.push(formatInline(escapeHtml(trimmed)));
      index++;
    }
    htmlParts.push(`<p>${paraLines.join('<br>')}</p>`);
  }

  return htmlParts.join('\n');
}
