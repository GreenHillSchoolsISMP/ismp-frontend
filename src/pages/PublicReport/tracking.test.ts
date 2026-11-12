import { describe, expect, it } from 'vitest';
import {
  attemptsLeftNote,
  canonicalStatus,
  looksLikeTicket,
  normaliseTicket,
  stageOf,
} from './tracking';

describe('normaliseTicket', () => {
  it('trims and uppercases what was typed', () => {
    expect(normaliseTicket('  inc-20261028-0016 ')).toBe('INC-20261028-0016');
  });

  it('puts the dashes back however the number was copied or typed', () => {
    for (const typed of [
      'inc 20261028 0016',
      'INC20261028-0016',
      'INC-202610280016',
      'inc_20261028_0016',
      'inc.20261028.0016',
      'INC 20261028-0016',
    ]) {
      expect(normaliseTicket(typed)).toBe('INC-20261028-0016');
    }
    expect(normaliseTicket('req 20261025 0009')).toBe('REQ-20261025-0009');
  });

  it('only tidies what does not fit the shape, so the format message can explain it', () => {
    expect(normaliseTicket(' nope ')).toBe('NOPE');
    expect(looksLikeTicket(normaliseTicket('inc 2026 0016'))).toBe(false);
  });
});

describe('attemptsLeftNote', () => {
  it('says nothing until only a few tries are left', () => {
    expect(attemptsLeftNote(5)).toBe('');
    expect(attemptsLeftNote(4)).toBe('');
    expect(attemptsLeftNote(0)).toBe('');
  });

  it('counts the last few tries down', () => {
    expect(attemptsLeftNote(3)).toMatch(/3 tries left/);
    expect(attemptsLeftNote(2)).toMatch(/2 tries left/);
    expect(attemptsLeftNote(1)).toMatch(/1 try left/);
  });
});

describe('looksLikeTicket', () => {
  it('accepts the numbers the backend mints', () => {
    expect(looksLikeTicket('INC-20261028-0016')).toBe(true);
    expect(looksLikeTicket('REQ-20261025-0009')).toBe(true);
  });

  it('accepts a number longer than four digits', () => {
    expect(looksLikeTicket('INC-20261028-12345')).toBe(true);
  });

  it('accepts lower case and stray spaces', () => {
    expect(looksLikeTicket('  inc-20261028-0016 ')).toBe(true);
    expect(looksLikeTicket('req-20261025-0009')).toBe(true);
  });

  it('rejects anything that is not a ticket number', () => {
    expect(looksLikeTicket('nope')).toBe(false);
    expect(looksLikeTicket('INC-2026-0317')).toBe(false);
    expect(looksLikeTicket('INC-20261028')).toBe(false);
    expect(looksLikeTicket('ABC-20261028-0016')).toBe(false);
    expect(looksLikeTicket('INC-20261028-001')).toBe(false);
  });
});

describe('canonicalStatus', () => {
  it('keeps the four steps as they are', () => {
    expect(canonicalStatus('Reported')).toBe('Reported');
    expect(canonicalStatus('In Progress')).toBe('In progress');
    expect(canonicalStatus('On Hold')).toBe('On hold');
    expect(canonicalStatus('Resolved')).toBe('Resolved');
  });

  it('shows waiting work as on hold', () => {
    expect(canonicalStatus('Awaiting Info')).toBe('On hold');
    expect(canonicalStatus('Pending Parts')).toBe('On hold');
  });

  it('ignores case and stray separators', () => {
    expect(canonicalStatus('in_progress')).toBe('In progress');
    expect(canonicalStatus(' ON-HOLD ')).toBe('On hold');
  });

  it('keeps a closed ticket on its own step after Resolved', () => {
    expect(canonicalStatus('Closed')).toBe('Closed');
    expect(canonicalStatus('CLOSED')).toBe('Closed');
  });

  it('treats a status it does not know as just reported', () => {
    expect(canonicalStatus('escalated')).toBe('Reported');
  });
});

describe('stageOf', () => {
  it('numbers the steps from zero', () => {
    expect(stageOf('Reported')).toBe(0);
    expect(stageOf('In progress')).toBe(1);
    expect(stageOf('On hold')).toBe(2);
    expect(stageOf('Resolved')).toBe(3);
    expect(stageOf('Closed')).toBe(4);
  });
});
