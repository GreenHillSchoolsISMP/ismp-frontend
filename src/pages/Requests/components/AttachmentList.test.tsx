import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { installApiMock } from '../../../test/apiMock';
import { AttachmentList } from './AttachmentList';

function readStylesheet(name: string): string {
  const self = decodeURIComponent(import.meta.url.replace(/^file:\/\//, ''));
  const dir = self.slice(0, self.lastIndexOf('/')).replace(/^\/(?=[A-Za-z]:)/, '');
  return readFileSync(`${dir}/${name}`, 'utf8').replace(/\r\n/g, '\n');
}

function rule(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  expect(start).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf('}', start));
}

describe('AttachmentList layout', () => {
  beforeEach(() => {
    installApiMock({
      ticketAttachments: {
        'TICKET-1': [
          {
            id: 1,
            original_name: 'a-very-long-attachment-name-that-must-truncate.pdf',
            content_type: 'application/pdf',
            size: 2048,
            created_at: '2026-11-24T12:00:00Z',
          },
        ],
      },
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('keeps the complete filename available as a tooltip on the truncated row', async () => {
    const filename = 'a-very-long-attachment-name-that-must-truncate.pdf';
    render(
      <div className="att-scope">
        <AttachmentList ticketNumber="TICKET-1" emptyLabel="No files" />
      </div>
    );

    expect(await screen.findByTitle(filename)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open' })).toBeInTheDocument();
  });

  it('keeps requester and officer attachment rows within their cards', () => {
    const shared = readStylesheet('AttachmentList.css');
    const requester = readStylesheet('../RequestDetail.css');
    const sharedRow = rule(shared, '.att-scope .detail-file');
    const requesterRow = rule(requester, '.ticket-detail-page .detail-file');

    for (const row of [sharedRow, requesterRow]) {
      expect(row).toContain('box-sizing: border-box');
      expect(row).toContain('width: 100%');
      expect(row).toContain('min-width: 0');
    }

    expect(rule(shared, '.att-scope .detail-file > *')).toContain('min-width: 0');
    expect(rule(shared, '.att-scope .detail-file__name')).toContain(
      'text-overflow: ellipsis'
    );
    expect(rule(shared, '.att-scope .detail-file__size')).toContain(
      'flex: 0 0 auto'
    );
    expect(rule(shared, '.att-scope .detail-file__open')).toContain(
      'white-space: nowrap'
    );
    expect(shared).toContain('@media (max-width: 359px)');
    expect(shared).toContain('align-items: stretch');
    expect(requester).toContain('@media (max-width: 359px)');
  });
});
