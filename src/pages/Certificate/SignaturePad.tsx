import { useCallback, useEffect, useRef } from "react";

interface SignaturePadProps {
  /** Called with a PNG data URL once there is ink, and with null after Clear. */
  onChange: (dataUrl: string | null) => void;
  /** A short line under the pad, e.g. "Use a finger or the mouse". */
  hint?: string;
  label?: string;
}

/**
 * Draws a signature with a finger, a pen or the mouse.
 *
 * The canvas is sized in device pixels so the line stays smooth on a phone,
 * and `touch-action: none` (from the stylesheet) stops the page scrolling while
 * the pen is down. Strokes are joined with quadratic curves through the mid
 * points, which is what makes a quick scrawl look continuous rather than
 * angular.
 */
export function SignaturePad({
  onChange,
  hint = "Sign with a finger, a pen or the mouse.",
  label = "Signature pad",
}: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const inked = useRef(false);

  /** The canvas's CSS size, measured, so drawing coordinates match the pen. */
  const measure = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 320;
    const height = canvas.clientHeight || 190;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineWidth = 2.2;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#12224a";
    return context;
  }, []);

  useEffect(() => {
    measure();
  }, [measure]);

  const positionOf = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  /** A data URL of what is on the pad, or null when it is blank. */
  const picture = () => {
    const canvas = canvasRef.current;
    if (!canvas || !inked.current) return null;
    try {
      const url = canvas.toDataURL("image/png");
      return url && url.length > 32 ? url : null;
    } catch {
      return null;
    }
  };

  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const context = measure();
    if (!context) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drawing.current = true;
    const point = positionOf(event);
    lastPoint.current = point;
    context.beginPath();
    context.moveTo(point.x, point.y);
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const context = canvasRef.current?.getContext("2d");
    const previous = lastPoint.current;
    if (!context || !previous) return;
    event.preventDefault();
    const point = positionOf(event);
    const middle = { x: (previous.x + point.x) / 2, y: (previous.y + point.y) / 2 };
    context.beginPath();
    context.moveTo(previous.x, previous.y);
    context.quadraticCurveTo(previous.x, previous.y, middle.x, middle.y);
    context.stroke();
    lastPoint.current = point;
    if (!inked.current) {
      inked.current = true;
    }
  };

  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    lastPoint.current = null;
    inked.current = true;
    onChange(picture());
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
    inked.current = false;
    lastPoint.current = null;
    drawing.current = false;
    onChange(null);
  };

  return (
    <div className="sign-pad-wrap">
      <canvas
        ref={canvasRef}
        className="sign-pad"
        role="img"
        aria-label={label}
        data-testid="signature-pad"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onPointerLeave={() => {
          if (drawing.current) end();
        }}
      />
      <div className="sign-pad-bar">
        <span className="sign-pad-hint">{hint}</span>
        <button type="button" className="bk-btn" onClick={clear}>
          Clear
        </button>
      </div>
    </div>
  );
}

export default SignaturePad;
