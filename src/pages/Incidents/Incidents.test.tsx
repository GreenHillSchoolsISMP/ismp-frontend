import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_INCIDENTS } from '../../data/mockData';
import { Incidents } from './Incidents';

const renderPage = () =>
  render(
    <MemoryRouter>
      <Incidents />
    </MemoryRouter>,
  );

const shownIds = () =>
  screen
    .queryAllByTestId(/^incident-list-row-/)
    .map((row) => row.getAttribute('data-testid')!.replace('incident-list-row-', ''));

let blobs: Blob[];
let clicked: string[];

beforeEach(() => {
  window.localStorage.clear();
  blobs = [];
  clicked = [];
  URL.createObjectURL = vi.fn((blob: Blob) => {
    blobs.push(blob);
    return 'blob:mock';
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    clicked.push(this.download);
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const readBlob = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });

describe('Incident search and filters', () => {
  it('searches as you type and shows the count', () => {
    renderPage();
    fireEvent.change(screen.getByTestId('incident-search'), { target: { value: 'projector' } });

    expect(shownIds()).toEqual(['INC-20261104-0017', 'INC-20261101-0003']);
    expect(screen.getByTestId('incident-count')).toHaveTextContent('2 of 5 incidents');
  });

  it('combines the toolbar filters with the SLA buttons', () => {
    renderPage();
    fireEvent.change(screen.getByTestId('incident-filter-priority'), { target: { value: 'Critical' } });
    expect(shownIds()).toEqual(['INC-20261104-0017', 'INC-20261104-0013']);

    fireEvent.click(screen.getByTestId('incident-filter-at-risk'));
    fireEvent.change(screen.getByTestId('incident-filter-assignee'), { target: { value: 'unassigned' } });
    expect(shownIds()).toEqual(['INC-20261104-0017', 'INC-20261104-0013']);
  });

  it('shows a message and disables export when nothing matches', () => {
    renderPage();
    fireEvent.change(screen.getByTestId('incident-search'), { target: { value: 'zebra' } });

    expect(screen.getByText('No incidents match these filters.')).toBeInTheDocument();
    expect(screen.getByTestId('incident-export')).toBeDisabled();
  });

  it('clears every filter', () => {
    renderPage();
    expect(screen.getByTestId('incident-clear')).toBeDisabled();

    fireEvent.change(screen.getByTestId('incident-search'), { target: { value: 'zebra' } });
    fireEvent.click(screen.getByTestId('incident-clear'));

    expect(shownIds()).toHaveLength(INITIAL_INCIDENTS.length);
    expect(screen.getByTestId('incident-search')).toHaveValue('');
  });
});

describe('Saved filters', () => {
  it('saves a filter, resets, then applies it again from the list', () => {
    renderPage();
    expect(screen.getByTestId('incident-saved-save')).toBeDisabled();

    fireEvent.change(screen.getByTestId('incident-filter-assignee'), { target: { value: 'unassigned' } });
    fireEvent.change(screen.getByTestId('incident-saved-name'), { target: { value: 'Needs an owner' } });
    fireEvent.click(screen.getByTestId('incident-saved-save'));
    expect(within(screen.getByTestId('incident-saved')).getByText('Needs an owner')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('incident-clear'));
    expect(shownIds()).toEqual(INITIAL_INCIDENTS.map((incident) => incident.id));

    fireEvent.change(screen.getByTestId('incident-saved'), { target: { value: 'Needs an owner' } });
    expect(shownIds()).toEqual(INITIAL_INCIDENTS.map((incident) => incident.id));
  });

  it('keeps saved filters after the page is opened again', () => {
    renderPage();
    fireEvent.change(screen.getByTestId('incident-filter-priority'), { target: { value: 'Low' } });
    fireEvent.change(screen.getByTestId('incident-saved-name'), { target: { value: 'Low only' } });
    fireEvent.click(screen.getByTestId('incident-saved-save'));
    cleanup();

    renderPage();
    expect(within(screen.getByTestId('incident-saved')).getByText('Low only')).toBeInTheDocument();
  });

  it('deletes a saved filter', () => {
    renderPage();
    fireEvent.change(screen.getByTestId('incident-filter-priority'), { target: { value: 'Low' } });
    fireEvent.change(screen.getByTestId('incident-saved-name'), { target: { value: 'Low only' } });
    fireEvent.click(screen.getByTestId('incident-saved-save'));
    fireEvent.click(screen.getByTestId('incident-saved-delete'));

    expect(within(screen.getByTestId('incident-saved')).queryByText('Low only')).not.toBeInTheDocument();
  });
});

describe('Export', () => {
  it('exports exactly the tickets on screen', async () => {
    renderPage();
    fireEvent.change(screen.getByTestId('incident-filter-priority'), { target: { value: 'Critical' } });
    expect(screen.getByTestId('incident-export')).toHaveTextContent('Export CSV (2)');

    fireEvent.click(screen.getByTestId('incident-export'));

    expect(clicked).toHaveLength(1);
    expect(clicked[0]).toMatch(/^incidents-\d{4}-\d{2}-\d{2}\.csv$/);
    const text = await readBlob(blobs[0]);
    const lines = text.replace('﻿', '').split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines.slice(1).map((line) => line.split(',')[0])).toEqual(shownIds());
    await waitFor(() => expect(screen.getByText('Exported 2 incidents')).toBeInTheDocument());
  });
});
