import { Paperclip } from 'lucide-react';
import type { ChangeEvent } from 'react';

interface FileDropProps {
  files: readonly File[];
  onChange: (files: File[]) => void;
}

/**
 * The optional "Photos or documents" area. It is a label around a real file
 * input, so a tap, a click and the keyboard all open the picker, and the chosen
 * names stay visible underneath.
 */
export function FileDrop({ files, onChange }: FileDropProps) {
  const add = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    if (picked.length) onChange([...files, ...picked]);
    // Clearing the input lets the same file be picked again after a mistake.
    event.target.value = '';
  };

  return (
    <div className="pr-field pr-full">
      <span className="pr-legend">
        Photos or documents <span className="pr-hint">optional</span>
      </span>
      <label className="pr-drop" htmlFor="pr-f-files">
        <span className="pr-drop-ico">
          <Paperclip className="pr-ico" aria-hidden="true" />
        </span>
        <span>
          <b>Add photos or files</b>
          <span className="pr-hint">Images or PDF, up to 10 MB each</span>
        </span>
      </label>
      <input
        className="sr-only"
        id="pr-f-files"
        type="file"
        multiple
        accept="image/*,.pdf"
        onChange={add}
      />
      {files.length ? (
        <ul className="pr-files">
          {files.map((file, index) => (
            <li key={`${index}-${file.name}`}>{file.name}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
