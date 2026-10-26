import { Check } from 'lucide-react';

interface PartOneSummaryProps {
  subcategory: string;
  campus: string;
  where: string;
  /** Sends the person back to part 1 with the caret in the first field. */
  onEdit: () => void;
}

/**
 * The green recap at the top of part 2: what part 1 already answered, plus the
 * one way back to change it.
 */
export function PartOneSummary({
  subcategory,
  campus,
  where,
  onEdit,
}: PartOneSummaryProps) {
  return (
    <div className="pr-p1sum">
      <span className="pr-ok-dot" aria-hidden="true">
        <Check className="pr-ico" />
      </span>
      <span className="pr-p1sum-text">
        <b>Part 1</b> {subcategory} · {campus} · {where}
      </span>
      <button type="button" className="pr-linkbtn" onClick={onEdit}>
        Edit
      </button>
    </div>
  );
}
