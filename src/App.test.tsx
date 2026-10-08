// import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App';

describe('App', () => {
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