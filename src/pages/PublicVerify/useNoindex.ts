import { useEffect } from "react";

/**
 * Public certificate pages must stay out of search engines, and the app shell
 * has no place to put a meta tag, so it is added while the page is mounted and
 * taken away again on the way out.
 */
export function useNoindex() {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);
}
