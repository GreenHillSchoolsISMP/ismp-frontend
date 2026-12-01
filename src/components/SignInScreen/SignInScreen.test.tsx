import { act } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SignInScreen from './SignInScreen';

const LOGIN_URL = 'https://auth.example.test';

describe('SignInScreen', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv('VITE_AUTH_LOGIN_URL', LOGIN_URL);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('shows nothing at first, so a fast sign-in never flashes a screen', () => {
    render(<SignInScreen />);

    expect(screen.queryByRole('status')).toBeNull();

    act(() => void vi.advanceTimersByTime(299));
    expect(screen.queryByRole('status')).toBeNull();

    act(() => void vi.advanceTimersByTime(1));
    expect(screen.getByRole('status')).toHaveTextContent('Signing you in…');
  });

  it('admits a slow sign-in and offers the ways out', () => {
    vi.stubEnv('VITE_AUTH_LOGIN_URL', LOGIN_URL);
    const onRetry = vi.fn();
    render(<SignInScreen onRetry={onRetry} showWorkspaceLink />);

    act(() => void vi.advanceTimersByTime(300));
    expect(
      screen.queryByText('This is taking longer than usual.')
    ).not.toBeInTheDocument();

    act(() => void vi.advanceTimersByTime(8_000));
    expect(
      screen.getByText('This is taking longer than usual.')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    // The address comes from the environment, never from the source.
    expect(
      screen.getByRole('link', { name: 'Back to GreenHill workspace' })
    ).toHaveAttribute('href', `${LOGIN_URL}/workspaces`);
  });

  it('leaves out the workspace link when no address is configured', () => {
    vi.stubEnv('VITE_AUTH_LOGIN_URL', ' ');
    render(<SignInScreen onRetry={() => undefined} showWorkspaceLink />);

    act(() => void vi.advanceTimersByTime(8_000));

    expect(
      screen.queryByRole('link', { name: 'Back to GreenHill workspace' })
    ).toBeNull();
  });

  it('explains a failure straight away, without the quiet period', () => {
    const onRetry = vi.fn();
    render(
      <SignInScreen
        variant="error"
        title="We couldn't sign you in."
        message="The sign-in request was refused."
        onRetry={onRetry}
      />
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent("We couldn't sign you in.");
    expect(alert).toHaveTextContent('The sign-in request was refused.');
    // No spinner on a page that has stopped waiting.
    expect(document.querySelector('.signin-screen__ring')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
