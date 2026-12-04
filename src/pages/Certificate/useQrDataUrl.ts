import { useEffect, useState } from "react";
import QRCode from "qrcode";

/**
 * A QR code drawn in the browser, as a data URL ready for an `<img>`.
 *
 * Drawing it here rather than asking the server keeps the certificate sheet
 * printable from any browser: the picture is part of the page the moment it
 * renders. Vite bundles `qrcode` from node_modules; nothing is fetched.
 */
export function useQrDataUrl(value: string, width = 240): string {
  const [dataUrl, setDataUrl] = useState("");

  useEffect(() => {
    if (!value) {
      setDataUrl("");
      return;
    }
    let live = true;
    try {
      void QRCode.toDataURL(value, {
        width,
        margin: 1,
        errorCorrectionLevel: "M",
        color: { dark: "#12224a", light: "#ffffff" },
      }).then(
        (url) => {
          if (live) setDataUrl(url);
        },
        () => {
          if (live) setDataUrl("");
        }
      );
    } catch {
      // A browser without a canvas (or a test environment) simply shows the
      // address in words instead of a picture.
      setDataUrl("");
    }
    return () => {
      live = false;
    };
  }, [value, width]);

  return dataUrl;
}
