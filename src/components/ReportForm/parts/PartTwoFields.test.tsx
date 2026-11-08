import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PART_TWO_FIELDS } from '../../../pages/PublicReport/constants';
import { PartTwoFields } from './PartTwoFields';

vi.mock('../../../hooks/useAttachmentRules', async () => {
  const { FALLBACK_ATTACHMENT_RULES } = await import(
    '../../../utils/attachmentRules'
  );
  return {
    useAttachmentRules: () => ({
      rules: FALLBACK_ATTACHMENT_RULES,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
  };
});

const IDLE_LOCATION = { status: 'idle' } as const;

afterEach(cleanup);

const noop = () => undefined;

const EMPTY_DRAFT = {
  title: 'Socket sparking',
  subcategory: '1',
  campus: '1',
  location: '',
  description: '',
};

function renderFields(
  overrides: Partial<Parameters<typeof PartTwoFields>[0]> = {}
) {
  return render(
    <PartTwoFields
      draft={EMPTY_DRAFT}
      errors={{}}
      files={[]}
      locationState={IDLE_LOCATION}
      onRequestLocation={noop}
      onLocation={noop}
      onDescription={noop}
      onFiles={noop}
      {...overrides}
    />
  );
}

describe('PartTwoFields', () => {
  it('stacks the questions and the file area', () => {
    const { container } = renderFields();

    expect(screen.getByLabelText('Location')).toBeInTheDocument();
    expect(screen.getByLabelText('Description')).toBeInTheDocument();
    expect(screen.getByLabelText('Photos / Attachments')).toBeInTheDocument();

    expect(container.children[0]).toHaveClass('pr-grid2');
  });

  it('offers the two part 2 fields', () => {
    renderFields();

    expect(PART_TWO_FIELDS).toHaveLength(2);
    expect(screen.getByLabelText('Location')).toHaveAttribute(
      'id',
      'pr-f-location'
    );
    expect(screen.getByLabelText('Description')).toHaveAttribute(
      'id',
      'pr-f-description'
    );
  });

  it('offers the location shortcut beside the place it fills in', () => {
    renderFields();

    expect(
      screen.getByRole('button', { name: 'Use my location' })
    ).toBeInTheDocument();
  });

  it('reports what is typed back to the form', () => {
    const onLocation = vi.fn();
    const onDescription = vi.fn();
    renderFields({ onLocation, onDescription });

    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'Block B, Room 201' },
    });
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'The socket sparked twice.' },
    });

    expect(onLocation).toHaveBeenCalledWith('Block B, Room 201');
    expect(onDescription).toHaveBeenCalledWith('The socket sparked twice.');
  });

  it('counts the characters of the description up to the staff limit', () => {
    renderFields({ draft: { ...EMPTY_DRAFT, description: 'Sparks' } });

    expect(screen.getByText('6/1000')).toBeInTheDocument();
    expect(screen.getByLabelText('Description')).toHaveAttribute(
      'maxLength',
      '1000'
    );
  });

  it('ties a part 2 error to its own field', () => {
    renderFields({
      errors: { description: 'Description is required' },
    });

    const description = screen.getByLabelText('Description');
    expect(description).toHaveAttribute('aria-invalid', 'true');
    expect(description).toHaveAttribute('aria-describedby', 'pr-e-description');
    expect(screen.getByText('Description is required')).toHaveAttribute(
      'id',
      'pr-e-description'
    );
  });
});