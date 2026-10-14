// import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { installApiMock } from './test/apiMock';

describe('App', () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders the Home page', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );
    // Looking for the main greeting text to confirm Home loaded
    expect(screen.getByText(/What do you need help with today/i)).toBeInTheDocument();
  });
});