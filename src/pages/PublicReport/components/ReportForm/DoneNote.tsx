import { Check } from 'lucide-react';

interface DoneNoteProps {
  /** True once all five required details are answered. */
  show: boolean;
}

/**
 * The green note that replaces the progress bar's job once nothing is missing.
 * The live region is always in the document so the sentence is read out when it
 * appears, and stays empty (and collapsed) until then.
 */
export function DoneNote({ show }: DoneNoteProps) {
  return (
    <p className="pr-done-note" role="status">
      {show ? (
        <>
          <Check className="pr-ico" aria-hidden="true" />
          All the required details are filled in. You can add photos or files
          below if you like, then click Submit.
        </>
      ) : null}
    </p>
  );
}
