import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { StaffLogo } from './StaffLogo';

afterEach(cleanup);

describe('StaffLogo', () => {
  it('shows the new staff logo inside a circular badge', () => {
    render(<StaffLogo alt="GreenHill Schools ISMP" className="header-logo" />);

    const image = screen.getByAltText('GreenHill Schools ISMP');
    expect(image.getAttribute('src')).toContain('ismp-logo');

    const badge = image.parentElement;
    expect(badge).toHaveClass('staff-logo');
    expect(badge).toHaveClass('header-logo');
    expect(image).toHaveClass('staff-logo__image');
  });

  it('is a plain image, never a link or a button', () => {
    render(<StaffLogo alt="ISMP logo" />);

    const image = screen.getByAltText('ISMP logo');
    expect(image.tagName).toBe('IMG');
    expect(image.closest('a')).toBeNull();
    expect(image.closest('button')).toBeNull();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
