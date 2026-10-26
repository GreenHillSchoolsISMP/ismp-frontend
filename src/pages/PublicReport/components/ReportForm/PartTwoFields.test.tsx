import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PART_TWO_FIELDS } from '../../constants';
import { PartTwoFields } from './PartTwoFields';

afterEach(cleanup);

const noop = () => undefined;

const EMPTY_DRAFT = {
  subcategoryId: '1',
  campusId: '1',
  where: 'Block B',
  when: '',
  description: '',
};

const FULL_DRAFT = {
  ...EMPTY_DRAFT,
  when: '2026-10-01T09:30',
  description: 'The socket sparked twice.',
};

function renderFields(
  overrides: Partial<Parameters<typeof PartTwoFields>[0]> = {}
) {
  return render(
    <PartTwoFields
      draft={EMPTY_DRAFT}
      errors={{}}
      subcategory="Theft"
      campus="GreenHill Main — Kasoa"
      files={[]}
      allFilled={false}
      onWhen={noop}
      onDescription={noop}
      onFiles={noop}
      onEditPartOne={noop}
      {...overrides}
    />
  );
}

describe('PartTwoFields', () => {
  it('stacks the recap, the green note, the questions and the file area', () => {
    const { container } = renderFields();

    expect(
      screen.getByText('Theft · GreenHill Main — Kasoa · Block B')
    ).toBeInTheDocument();
    expect(screen.getByLabelText('When did it happen?')).toBeInTheDocument();
    expect(screen.getByLabelText('What happened?')).toBeInTheDocument();
    expect(screen.getByText('Add photos or files')).toBeInTheDocument();

    expect(container.children[0]).toHaveClass('pr-p1sum');
    expect(container.children[1]).toHaveClass('pr-done-note');
    expect(container.children[2]).toHaveClass('pr-grid2');
  });

  it('offers the two part 2 fields', () => {
    renderFields();

    expect(PART_TWO_FIELDS).toHaveLength(2);
    expect(screen.getByLabelText('When did it happen?')).toHaveAttribute(
      'id',
      'pr-f-when'
    );
    expect(screen.getByLabelText('What happened?')).toHaveAttribute(
      'id',
      'pr-f-description'
    );
  });

  it('caps the when field at now so the future cannot be reported', () => {
    renderFields();

    expect(screen.getByLabelText('When did it happen?')).toHaveAttribute(
      'max',
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    );
  });

  it('reports what is typed back to the form', () => {
    const onWhen = vi.fn();
    const onDescription = vi.fn();
    renderFields({ onWhen, onDescription });

    fireEvent.change(screen.getByLabelText('When did it happen?'), {
      target: { value: '2026-10-01T09:30' },
    });
    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'The socket sparked twice.' },
    });

    expect(onWhen).toHaveBeenCalledWith('2026-10-01T09:30');
    expect(onDescription).toHaveBeenCalledWith('The socket sparked twice.');
  });

  it('ties a part 2 error to its own field', () => {
    renderFields({
      errors: {
        description: 'Please describe what happened (at least 10 characters).',
      },
    });

    const description = screen.getByLabelText('What happened?');
    expect(description).toHaveAttribute('aria-invalid', 'true');
    expect(description).toHaveAttribute('aria-describedby', 'pr-e-description');
    expect(
      screen.getByText('Please describe what happened (at least 10 characters).')
    ).toHaveAttribute('id', 'pr-e-description');
  });

  it('shows the green note only once nothing is missing', () => {
    const { rerender } = renderFields();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    rerender(
      <PartTwoFields
        draft={FULL_DRAFT}
        errors={{}}
        subcategory="Theft"
        campus="GreenHill Main — Kasoa"
        files={[]}
        allFilled
        onWhen={noop}
        onDescription={noop}
        onFiles={noop}
        onEditPartOne={noop}
      />
    );

    expect(screen.getByRole('status')).toHaveTextContent(
      'All the required details are filled in. You can add photos or files below if you like, then click Submit.'
    );
  });
});
