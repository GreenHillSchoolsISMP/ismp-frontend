import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { PartOneSummary } from './PartOneSummary';

afterEach(cleanup);

function renderSummary(onEdit = vi.fn()) {
  render(
    <PartOneSummary
      title="Socket sparking"
      subcategory="Network Outage"
      campus="Greenhill Kibuli — Kibuli"
      onEdit={onEdit}
    />
  );
  return { onEdit };
}

describe('PartOneSummary', () => {
  it('recaps what part 1 answered', () => {
    renderSummary();

    expect(
      screen.getByText(
        'Socket sparking · Network Outage · Greenhill Kibuli — Kibuli'
      )
    ).toBeInTheDocument();
    expect(screen.getByText('Part 1')).toBeInTheDocument();
  });

  it('offers Edit as the only control', async () => {
    const user = userEvent.setup();
    const { onEdit } = renderSummary();

    const button = screen.getByRole('button', { name: 'Edit' });
    expect(button).toHaveAttribute('type', 'button');
    await user.click(button);

    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('hides the tick from assistive technology', () => {
    const { container } = render(
      <PartOneSummary
        title="Socket sparking"
        subcategory="Network Outage"
        campus="Kibuli"
        onEdit={vi.fn()}
      />
    );

    expect(container.querySelector('.pr-ok-dot')).toHaveAttribute(
      'aria-hidden',
      'true'
    );
  });
});
