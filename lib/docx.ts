import { unzipSync } from 'fflate';
import { XMLParser } from 'fast-xml-parser';

export function extractDocxText(bytes: Uint8Array) {
  const archive = unzipSync(bytes, {
    filter: ({ name }) => /^word\/(?:document|header\d*|footer\d*)\.xml$/i.test(name),
  });
  const documentParts = Object.entries(archive)
    .sort(([left], [right]) =>
      left.includes('document.xml')
        ? -1
        : right.includes('document.xml')
          ? 1
          : left.localeCompare(right),
    );
  const parser = new XMLParser({
    ignoreAttributes: false,
    preserveOrder: true,
    trimValues: false,
    parseTagValue: false,
    processEntities: true,
  });
  return documentParts
    .map(([, xml]) =>
      docxNodeText(parser.parse(new TextDecoder('utf-8').decode(xml))),
    )
    .join('\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 100_000);
}

function docxNodeText(node: unknown, inText = false): string {
  if (typeof node === 'string' || typeof node === 'number') return `${node}`;
  if (Array.isArray(node)) return node.map((child) => docxNodeText(child, inText)).join('');
  if (!node || typeof node !== 'object') return '';
  return Object.entries(node as Record<string, unknown>)
    .map(([key, value]) => {
      if (key === ':@') return '';
      if (key === '#text') return inText ? docxNodeText(value, true) : '';
      if (key === 'w:tab') return '\t';
      const text = docxNodeText(value, key === 'w:t');
      if (key === 'w:p') return `${text}\n`;
      if (key === 'w:br' || key === 'w:cr') return '\n';
      return text;
    })
    .join('');
}
