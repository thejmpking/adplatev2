export function sanitizeSvg(rawSvg: string): string {
  // Strip script tags, foreignObject, iframe/object/embed, event handlers, and javascript: URIs
  let cleaned = rawSvg
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<(iframe|object|embed|link|meta|base)[^>]*\/?>/gi, '')
    .replace(/<\/(iframe|object|embed|link|meta|base)>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href|src)\s*=\s*("|\')\s*(javascript:|data:text\/html)[^"\']*\2/gi, '');

  if (!/<svg[\s>]/i.test(cleaned)) {
    throw new Error('Invalid SVG file');
  }
  return cleaned.trim();
}
