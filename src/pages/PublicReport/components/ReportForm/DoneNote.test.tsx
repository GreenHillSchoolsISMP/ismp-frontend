import { render, screen, cleanup } from '@testing-library/react';
import { describe, it, expect, afterEach } from 'vitest';
import { DoneNote } from './DoneNote';

afterEach(cleanup);

describe('DoneNote', () => {
  it('stays empty until every detail is in', () => {
    render(<DoneNote show={false} />);

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('tells the person what is left to do once nothing is missing', () => {
    render(<DoneNote show />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'All the required details are filled in. You can add photos or files below if you like, then click Submit.'
    );
  });

  it('keeps one live region whether or not it has something to say', () => {
    const { rerender } = render(<DoneNote show={false} />);
    const region = screen.getByRole('status');

    rerender(<DoneNote show />);

    expect(screen.getByRole('status')).toBe(region);
  });
});
