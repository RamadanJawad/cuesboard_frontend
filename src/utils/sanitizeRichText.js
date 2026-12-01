const ALLOWED_TAGS = new Set([
  'p', 'br', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'blockquote', 'a',
]);
const BLOCKED_TAGS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math']);

function copySafeNode(node, parent) {
  if (node.nodeType === Node.TEXT_NODE) {
    parent.append(document.createTextNode(node.nodeValue || ''));
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;

  const tag = node.tagName.toLowerCase();
  if (BLOCKED_TAGS.has(tag)) return;
  const normalizedTag = tag === 'div' ? 'p' : tag;
  if (!ALLOWED_TAGS.has(normalizedTag)) {
    Array.from(node.childNodes).forEach((child) => copySafeNode(child, parent));
    return;
  }

  const safeNode = document.createElement(normalizedTag);
  if (normalizedTag === 'a') {
    const href = node.getAttribute('href') || '';
    if (/^https?:\/\//i.test(href)) {
      safeNode.setAttribute('href', href);
      safeNode.setAttribute('target', '_blank');
      safeNode.setAttribute('rel', 'noopener noreferrer');
    }
  }
  Array.from(node.childNodes).forEach((child) => copySafeNode(child, safeNode));
  parent.append(safeNode);
}

export function sanitizeRichText(html) {
  if (typeof document === 'undefined' || !html) return '';
  const source = new DOMParser().parseFromString(String(html), 'text/html');
  const cleaned = document.createElement('div');
  Array.from(source.body.childNodes).forEach((node) => copySafeNode(node, cleaned));
  return cleaned.innerHTML;
}
