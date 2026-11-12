import { useEffect, useState } from 'react';

/**
 * A temporary address for showing a picked file in the page. It is made when
 * the file appears and given back when it goes, so nothing is left behind.
 * Where the browser cannot make one (or the file is not a picture) it is null.
 */
export function usePreviewUrl(file: File): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function' ||
      !file.type.startsWith('image/')
    ) {
      setUrl(null);
      return;
    }
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => {
      URL.revokeObjectURL(made);
    };
  }, [file]);

  return url;
}

interface PhotoThumbProps {
  file: File;
  /** Opens the full-size photo in a new tab when pressed. */
  openable?: boolean;
  className?: string;
}

/** A small picture of an attached photo, so it can be checked before sending. */
export function PhotoThumb({ file, openable = false, className }: PhotoThumbProps) {
  const url = usePreviewUrl(file);
  const classes = `photo-thumb${className ? ` ${className}` : ''}`;

  if (!url) {
    return (
      <span className={`${classes} photo-thumb--none`} aria-hidden="true">
        {file.name.split('.').pop()?.toUpperCase().slice(0, 4)}
      </span>
    );
  }

  const picture = <img src={url} alt="" className="photo-thumb-img" />;

  if (!openable) {
    return (
      <span className={classes} aria-hidden="true">
        {picture}
      </span>
    );
  }

  return (
    <a
      className={classes}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`View photo ${file.name}`}
      title={`View ${file.name}`}
    >
      {picture}
    </a>
  );
}
