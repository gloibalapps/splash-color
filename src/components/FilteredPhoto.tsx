import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  Canvas,
  Fill,
  ImageShader,
  Shader,
  useImage,
} from '@shopify/react-native-skia';

import {
  colourPointEffect,
  CONTRAST,
  type ColourPointSettings,
} from '../colour/effect';
import { colours } from '../theme';

type Props = {
  uri: string;
  settings: ColourPointSettings;
  width: number;
  height: number;
  onTap?: (nx: number, ny: number, viewX: number, viewY: number) => void;
};

function containRect(viewW: number, viewH: number, imgW: number, imgH: number) {
  const scale = Math.min(viewW / imgW, viewH / imgH);
  const width = imgW * scale;
  const height = imgH * scale;
  return {
    x: (viewW - width) / 2,
    y: (viewH - height) / 2,
    width,
    height,
  };
}

export function FilteredPhoto({ uri, settings, width, height, onTap }: Props) {
  const image = useImage(uri);
  const rect = useMemo(() => {
    if (!image) {
      return { x: 0, y: 0, width, height };
    }
    return containRect(width, height, image.width(), image.height());
  }, [image, width, height]);

  const uniforms = useMemo(
    () => ({
      uHue: settings.hue,
      uRange: settings.range,
      uStrength: settings.strength,
      uContrast: CONTRAST,
      uFiltered: settings.filtered ? 1 : 0,
    }),
    [settings],
  );

  return (
    <View style={{ width, height }}>
      <Canvas style={{ width, height }}>
        <Fill color={colours.ink} />
        {image ? (
          <Fill>
            <Shader source={colourPointEffect} uniforms={uniforms}>
              <ImageShader image={image} fit="contain" rect={{ x: 0, y: 0, width, height }} />
            </Shader>
          </Fill>
        ) : null}
      </Canvas>
      {onTap ? (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={(event) => {
            const viewX = event.nativeEvent.locationX;
            const viewY = event.nativeEvent.locationY;
            if (
              viewX < rect.x ||
              viewY < rect.y ||
              viewX > rect.x + rect.width ||
              viewY > rect.y + rect.height
            ) {
              return;
            }
            const nx = (viewX - rect.x) / rect.width;
            const ny = (viewY - rect.y) / rect.height;
            onTap(nx, ny, viewX, viewY);
          }}
        />
      ) : null}
    </View>
  );
}
