import {
  FilterMode,
  MipmapMode,
  Skia,
  TileMode,
  type SkImage,
} from '@shopify/react-native-skia';
import type { Frame } from 'react-native-vision-camera';
import type { SkiaOnFrameState } from 'react-native-vision-camera-skia';
import { scheduleOnRN } from 'react-native-worklets';

import { colourPointEffect, CONTRAST } from '../colour/effect';
import { liveSettings, sampleRequest } from '../colour/liveBridge';
import { sampleImage } from '../colour/sample';

const paint = Skia.Paint();

type SampleHandler = (r: number, g: number, b: number, token: number) => void;

export function makeOnFrame(onSample: SampleHandler) {
  return (
    frame: Frame,
    render: (onDraw: (state: SkiaOnFrameState) => void) => void,
  ) => {
    'worklet';
    try {
      const settings = liveSettings.getBlocking();
      const request = sampleRequest.getBlocking();
      const uniforms = [
        settings.hue,
        settings.range,
        settings.strength,
        CONTRAST,
        settings.filtered ? 1 : 0,
      ];

      render(({ canvas, frameTexture }: { canvas: SkiaOnFrameState['canvas']; frameTexture: SkImage }) => {
        const imageShader = frameTexture.makeShaderOptions(
          TileMode.Clamp,
          TileMode.Clamp,
          FilterMode.Linear,
          MipmapMode.None,
        );
        const shader = colourPointEffect.makeShaderWithChildren(uniforms, [imageShader]);
        paint.setShader(shader);
        canvas.drawImage(frameTexture, 0, 0, paint);

        if (request) {
          const sampled = sampleImage(frameTexture, request.nx, request.ny);
          sampleRequest.setBlocking(null);
          if (sampled) {
            scheduleOnRN(onSample, sampled.r, sampled.g, sampled.b, request.token);
          }
        }
      });
    } finally {
      frame.dispose();
    }
  };
}
