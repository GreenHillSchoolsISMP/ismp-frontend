import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_PHOTO_SIDE,
  SHRINK_ABOVE_BYTES,
  shouldShrink,
  shrinkPhoto,
} from './shrinkPhoto';

const BIG = SHRINK_ABOVE_BYTES + 1024;

function jpeg(size: number, name = 'bed.jpg') {
  return new File([new Uint8Array(size)], name, { type: 'image/jpeg' });
}

/** A browser that can draw: a bitmap, and a canvas that saves a smaller JPEG. */
function stubBrowser(options: { width: number; height: number; blobBytes: number }) {
  const bitmap = {
    width: options.width,
    height: options.height,
    close: vi.fn(),
  };
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));

  const drawImage = vi.fn();
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage }),
    toBlob: (callback: (blob: Blob | null) => void) =>
      callback(new Blob([new Uint8Array(options.blobBytes)], { type: 'image/jpeg' })),
  };
  vi.spyOn(document, 'createElement').mockReturnValue(canvas as never);
  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
    value: () => undefined,
    configurable: true,
  });
  return { canvas, drawImage, bitmap };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('shouldShrink', () => {
  it('leaves a small photo alone', () => {
    stubBrowser({ width: 100, height: 100, blobBytes: 10 });

    expect(shouldShrink(jpeg(1024))).toBe(false);
  });

  it('leaves anything that is not a JPEG alone', () => {
    stubBrowser({ width: 100, height: 100, blobBytes: 10 });
    const png = new File([new Uint8Array(BIG)], 'a.png', { type: 'image/png' });

    expect(shouldShrink(png)).toBe(false);
  });

  it('shrinks a large JPEG where the browser can draw it', () => {
    stubBrowser({ width: 100, height: 100, blobBytes: 10 });

    expect(shouldShrink(jpeg(BIG))).toBe(true);
  });

  it('does nothing where the browser cannot draw', () => {
    vi.stubGlobal('createImageBitmap', undefined);

    expect(shouldShrink(jpeg(BIG))).toBe(false);
  });
});

describe('shrinkPhoto', () => {
  it('scales a big phone photo down to the longest side allowed', async () => {
    const { canvas, drawImage } = stubBrowser({
      width: 4000,
      height: 3000,
      blobBytes: 400_000,
    });

    const result = await shrinkPhoto(jpeg(BIG * 4));

    expect(canvas.width).toBe(MAX_PHOTO_SIDE);
    expect(canvas.height).toBe(1500);
    expect(drawImage).toHaveBeenCalled();
    expect(result.size).toBe(400_000);
    expect(result.type).toBe('image/jpeg');
  });

  it('keeps the file name', async () => {
    stubBrowser({ width: 4000, height: 3000, blobBytes: 400_000 });

    const result = await shrinkPhoto(jpeg(BIG * 4, 'broken bed.jpg'));

    expect(result.name).toBe('broken bed.jpg');
  });

  it('does not enlarge a photo that is already small in pixels', async () => {
    const { canvas } = stubBrowser({ width: 800, height: 600, blobBytes: 200_000 });

    await shrinkPhoto(jpeg(BIG));

    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(600);
  });

  it('keeps the original when the result is not smaller', async () => {
    stubBrowser({ width: 800, height: 600, blobBytes: BIG * 2 });
    const original = jpeg(BIG);

    expect(await shrinkPhoto(original)).toBe(original);
  });

  it('keeps the original when the browser cannot read the picture', async () => {
    stubBrowser({ width: 800, height: 600, blobBytes: 100 });
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('bad image')));
    const original = jpeg(BIG);

    expect(await shrinkPhoto(original)).toBe(original);
  });

  it('returns a small photo untouched, without drawing anything', async () => {
    const { drawImage } = stubBrowser({ width: 100, height: 100, blobBytes: 10 });
    const small = jpeg(2048);

    expect(await shrinkPhoto(small)).toBe(small);
    expect(drawImage).not.toHaveBeenCalled();
  });
});
