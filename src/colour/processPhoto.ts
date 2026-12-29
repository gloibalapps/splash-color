import {
  FilterMode,
  ImageFormat,
  MipmapMode,
  Skia,
  TileMode,
  type SkImage,
} from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';
import type { CameraOrientation } from 'react-native-vision-camera';

import {
  colourPointEffect,
  shaderUniforms,
  type ColourPointSettings,
} from './effect';
import { sampleImage } from './sample';

const TILE = 2048;

function fileUri(pathOrUri: string): string {
  if (pathOrUri.startsWith('file://') || pathOrUri.startsWith('content://') || pathOrUri.startsWith('asset://')) {
    return pathOrUri;
  }
  return `file://${pathOrUri}`;
}

async function loadImage(uri: string): Promise<SkImage> {
  const data = await Skia.Data.fromURI(fileUri(uri));
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (!image) {
    throw new Error('Could not read that photo.');
  }
  return image;
}

function orientImage(image: SkImage, orientation: CameraOrientation, mirrored: boolean): SkImage {
  if (orientation === 'up' && !mirrored) {
    return image;
  }

  const srcW = image.width();
  const srcH = image.height();
  const swap = orientation === 'left' || orientation === 'right';
  const dstW = swap ? srcH : srcW;
  const dstH = swap ? srcW : srcH;
  const surface = Skia.Surface.MakeOffscreen(dstW, dstH);
  if (!surface) {
    throw new Error('Could not orient that photo.');
  }

  const canvas = surface.getCanvas();
  canvas.save();
  if (orientation === 'right') {
    canvas.translate(dstW, 0);
    canvas.rotate(90, 0, 0);
  } else if (orientation === 'down') {
    canvas.translate(dstW, dstH);
    canvas.rotate(180, 0, 0);
  } else if (orientation === 'left') {
    canvas.translate(0, dstH);
    canvas.rotate(270, 0, 0);
  }
  if (mirrored) {
    canvas.translate(srcW, 0);
    canvas.scale(-1, 1);
  }
  canvas.drawImage(image, 0, 0);
  canvas.restore();
  surface.flush();
  return surface.makeImageSnapshot();
}

function drawFiltered(
  source: SkImage,
  settings: ColourPointSettings,
  destWidth: number,
  destHeight: number,
): SkImage {
  const surface = Skia.Surface.MakeOffscreen(destWidth, destHeight);
  if (!surface) {
    throw new Error('Could not allocate a drawing surface.');
  }

  const canvas = surface.getCanvas();
  const paint = Skia.Paint();
  const imageShader = source.makeShaderOptions(
    TileMode.Clamp,
    TileMode.Clamp,
    FilterMode.Linear,
    MipmapMode.None,
  );
  const shader = colourPointEffect.makeShaderWithChildren(shaderUniforms(settings), [imageShader]);
  paint.setShader(shader);

  if (destWidth === source.width() && destHeight === source.height()) {
    canvas.drawImage(source, 0, 0, paint);
  } else {
    canvas.drawImageRect(
      source,
      { x: 0, y: 0, width: source.width(), height: source.height() },
      { x: 0, y: 0, width: destWidth, height: destHeight },
      paint,
    );
  }

  surface.flush();
  return surface.makeImageSnapshot();
}

function drawFilteredTiled(source: SkImage, settings: ColourPointSettings): SkImage {
  const width = source.width();
  const height = source.height();
  const output = Skia.Surface.MakeOffscreen(width, height);
  if (!output) {
    throw new Error('This photo is too large to process on this device.');
  }
  const outCanvas = output.getCanvas();

  for (let y = 0; y < height; y += TILE) {
    for (let x = 0; x < width; x += TILE) {
      const tw = Math.min(TILE, width - x);
      const th = Math.min(TILE, height - y);
      const tileSurface = Skia.Surface.MakeOffscreen(tw, th);
      if (!tileSurface) {
        throw new Error('This photo is too large to process on this device.');
      }
      const tileCanvas = tileSurface.getCanvas();
      const paint = Skia.Paint();
      const imageShader = source.makeShaderOptions(
        TileMode.Clamp,
        TileMode.Clamp,
        FilterMode.Linear,
        MipmapMode.None,
      );
      const shader = colourPointEffect.makeShaderWithChildren(shaderUniforms(settings), [imageShader]);
      paint.setShader(shader);
      tileCanvas.drawImage(source, -x, -y, paint);
      tileSurface.flush();
      outCanvas.drawImage(tileSurface.makeImageSnapshot(), x, y);
    }
  }

  output.flush();
  return output.makeImageSnapshot();
}

export async function processPhotoUri(
  uri: string,
  settings: ColourPointSettings,
  orientation: CameraOrientation = 'up',
  mirrored = false,
): Promise<string> {
  const loaded = await loadImage(uri);
  const upright = orientImage(loaded, orientation, mirrored);

  let filtered: SkImage;
  try {
    filtered = drawFiltered(upright, settings, upright.width(), upright.height());
  } catch {
    filtered = drawFilteredTiled(upright, settings);
  }

  const bytes = filtered.encodeToBytes(ImageFormat.JPEG, 92);
  const file = new File(Paths.cache, `colour-point-${Date.now()}.jpg`);
  await file.write(bytes);
  return file.uri;
}

export async function samplePhotoUri(
  uri: string,
  nx: number,
  ny: number,
): Promise<{ r: number; g: number; b: number } | null> {
  const image = await loadImage(uri);
  return sampleImage(image, nx, ny);
}
