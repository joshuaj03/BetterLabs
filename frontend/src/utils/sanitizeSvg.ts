/**
 * Utility to sanitize raw SVG strings to prevent Stored / DOM XSS attacks.
 * Strips script tags, foreignObjects, event handlers (onload, onerror, etc.),
 * and dangerous URI schemes.
 */
export const sanitizeSvg = (rawSvg?: string | null): string => {
  if (!rawSvg || typeof rawSvg !== 'string') return '';
  const trimmed = rawSvg.trim();
  if (!trimmed.toLowerCase().includes('<svg')) return '';

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, 'image/svg+xml');

    const parserError = doc.querySelector('parsererror');
    if (parserError) {
      return '';
    }

    const svgElement = doc.querySelector('svg');
    if (!svgElement) return '';

    const allowedTags = new Set([
      'svg', 'g', 'path', 'circle', 'rect', 'line', 'polygon', 'polyline',
      'ellipse', 'defs', 'lineargradient', 'radialgradient', 'stop', 'text', 'tspan',
      'mask', 'clippath', 'use', 'symbol', 'style'
    ]);

    const forbiddenPatterns = [/javascript:/i, /vbscript:/i, /data:text\/html/i];

    const cleanNode = (node: Element) => {
      const tagName = node.tagName.toLowerCase();
      if (!allowedTags.has(tagName)) {
        node.remove();
        return;
      }

      // Check text content of <style> tags to prevent CSS injection expressions
      if (tagName === 'style') {
        const text = node.textContent || '';
        if (/expression|javascript:|behavior/i.test(text)) {
          node.remove();
          return;
        }
      }

      const attributes = Array.from(node.attributes);
      for (const attr of attributes) {
        const name = attr.name.toLowerCase();
        const value = attr.value;

        // Disallow all inline event handlers (onload, onerror, onclick, etc.)
        if (name.startsWith('on') || forbiddenPatterns.some((pattern) => pattern.test(value))) {
          node.removeAttribute(attr.name);
          continue;
        }

        // Validate links
        if (name === 'href' || name === 'xlink:href') {
          if (!value.startsWith('#') && !value.startsWith('data:image/')) {
            node.removeAttribute(attr.name);
          }
        }
      }

      // Recursively clean children
      const children = Array.from(node.children);
      for (const child of children) {
        cleanNode(child);
      }
    };

    cleanNode(svgElement);
    return svgElement.outerHTML;
  } catch {
    return '';
  }
};
