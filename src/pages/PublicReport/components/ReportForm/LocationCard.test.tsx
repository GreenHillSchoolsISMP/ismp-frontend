import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { LocationCard } from './LocationCard';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('LocationCard', () => {
  it('offers to read the location before anything is asked for', () => {
    const onRequest = vi.fn();
    render(<LocationCard state={{ status: 'idle' }} onRequest={onRequest} />);

    expect(screen.getByText('Turn on your location')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Use my location' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks the browser when the button is pressed', async () => {
    const user = userEvent.setup();
    const onRequest = vi.fn();
    render(<LocationCard state={{ status: 'idle' }} onRequest={onRequest} />);

    await user.click(screen.getByRole('button', { name: 'Use my location' }));

    expect(onRequest).toHaveBeenCalledTimes(1);
  });

  it('says it is working while the browser answers', () => {
    render(<LocationCard state={{ status: 'loading' }} onRequest={vi.fn()} />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Getting your location…'
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('confirms the reading and its accuracy', () => {
    render(
      <LocationCard
        state={{
          status: 'success',
          latitude: 5.5,
          longitude: -0.2,
          accuracy: 18.4,
        }}
        onRequest={vi.fn()}
      />
    );

    expect(screen.getByRole('status')).toHaveTextContent('Location added');
    expect(screen.getByText(/Accurate to about 18 m/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Update' })).toBeInTheDocument();
  });

  it('never claims sub-metre accuracy', () => {
    render(
      <LocationCard
        state={{ status: 'success', latitude: 5.5, longitude: -0.2, accuracy: 0 }}
        onRequest={vi.fn()}
      />
    );

    expect(screen.getByText(/Accurate to about 1 m/)).toBeInTheDocument();
  });

  it('lets the person ask for a fresh reading', async () => {
    const user = userEvent.setup();
    const onRequest = vi.fn();
    render(
      <LocationCard
        state={{ status: 'success', latitude: 5.5, longitude: -0.2, accuracy: 9 }}
        onRequest={onRequest}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Update' }));

    expect(onRequest).toHaveBeenCalledTimes(1);
  });

  it('reports a refused reading and keeps the button available', () => {
    render(
      <LocationCard
        state={{ status: 'error', message: 'Location access is blocked.' }}
        onRequest={vi.fn()}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Location access is blocked.'
    );
    expect(
      screen.getByRole('button', { name: 'Use my location' })
    ).toBeInTheDocument();
  });
});
