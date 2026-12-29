import {
  AlphaType,
  ColorType,
  type SkImage,
} from '@shopify/react-native-skia';

export type SampledPixel = {
  r: number;
  g: number;
  b: number;
};

/** Average a small patch so a single noisy camera pixel does not pick the hue. */
export function sampleImage(image: SkImage, nx: number, ny: number): SampledPixel | null {
  'worklet';
  const raster = image.makeNonTextureImage() ?? image;
  const width = raster.width();
  const height = raster.height();
  if (width < 1 || height < 1) {
    return null;
  }

  const cx = Math.max(0, Math.min(width - 1, Math.round(nx * (width - 1))));
  const cy = Math.max(0, Math.min(height - 1, Math.round(ny * (height - 1))));
  const x0 = Math.max(0, cx - 2);
  const y0 = Math.max(0, cy - 2);
  const rw = Math.min(5, width - x0);
  const rh = Math.min(5, height - y0);
  const pixels = raster.readPixels(x0, y0, {
    width: rw,
    height: rh,
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  });

  if (!pixels || pixels.length < 4) {
    return null;
  }

  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    r += pixels[i];
    g += pixels[i + 1];
    b += pixels[i + 2];
    count += 1;
  }
  if (count === 0) {
    return null;
  }
  return {
    r: Math.round(r / count),
    g: Math.round(g / count),
    b: Math.round(b / count),
  };
}
