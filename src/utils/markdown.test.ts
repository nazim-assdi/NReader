import test from 'node:test';
import assert from 'node:assert/strict';
import { extractMarkdownToc, parseMarkdownBlocks, tokenizeInline } from './markdown';

test('parseMarkdownBlocks parses headings, lists, tables, and extracts TOC', () => {
  const md = `# Overview
Executive brief paragraph.

## Key Metrics
| Metric | Value |
| --- | --- |
| Revenue | $4.2M |

- First point
- Second point
`;
  const blocks = parseMarkdownBlocks(md);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'heading');
  assert.equal(blocks[3].type, 'table');
  assert.equal(blocks[4].type, 'list');

  const toc = extractMarkdownToc(blocks);
  assert.equal(toc.length, 2);
  assert.equal(toc[0].id, 'overview');
  assert.equal(toc[1].text, 'Key Metrics');
});

test('tokenizeInline extracts bold, italic, code, and links', () => {
  const tokens = tokenizeInline('Read **policy** and *notes* with `v2` at [Site](https://example.com).');
  assert.equal(tokens.some((t) => t.type === 'bold' && t.value === 'policy'), true);
  assert.equal(tokens.some((t) => t.type === 'italic' && t.value === 'notes'), true);
  assert.equal(tokens.some((t) => t.type === 'code' && t.value === 'v2'), true);
  assert.equal(tokens.some((t) => t.type === 'link' && t.href === 'https://example.com'), true);
});
