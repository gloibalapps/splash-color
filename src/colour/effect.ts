import { Skia } from '@shopify/react-native-skia';

/** Galaxy S5 Colour Point defaults, matched to the reference shot. */
export const DEFAULT_HUE = 100;
export const DEFAULT_RANGE = 35;
export const DEFAULT_STRENGTH = 1.35;
export const CONTRAST = 1.15;

export type ColourPointSettings = {
  hue: number;
  range: number;
  strength: number;
  filtered: boolean;
};

export const DEFAULT_SETTINGS: ColourPointSettings = {
  hue: DEFAULT_HUE,
  range: DEFAULT_RANGE,
  strength: DEFAULT_STRENGTH,
  filtered: true,
};

/**
 * Selective-colour shader.
 * HSV mask with a 10° soft edge, saturation and value gates,
 * then the kept colour is saturation-boosted and the frame gets a contrast lift.
 */
export const COLOUR_POINT_SKSL = `
uniform shader src;
uniform float uHue;
uniform float uRange;
uniform float uStrength;
uniform float uContrast;
uniform float uFiltered;

float3 rgb2hsv(float3 c) {
  float maxc = max(c.r, max(c.g, c.b));
  float minc = min(c.r, min(c.g, c.b));
  float d = maxc - minc;
  float h = 0.0;
  if (d > 0.00001) {
    if (maxc == c.r) {
      h = 60.0 * mod((c.g - c.b) / d, 6.0);
    } else if (maxc == c.g) {
      h = 60.0 * ((c.b - c.r) / d + 2.0);
    } else {
      h = 60.0 * ((c.r - c.g) / d + 4.0);
    }
  }
  if (h < 0.0) {
    h += 360.0;
  }
  float s = maxc > 0.00001 ? d / maxc : 0.0;
  return float3(h, s, maxc);
}

float3 hsv2rgb(float3 hsv) {
  float h = hsv.x;
  float s = hsv.y;
  float v = hsv.z;
  float c = v * s;
  float x = c * (1.0 - abs(mod(h / 60.0, 2.0) - 1.0));
  float m = v - c;
  float3 rgb;
  if (h < 60.0) {
    rgb = float3(c, x, 0.0);
  } else if (h < 120.0) {
    rgb = float3(x, c, 0.0);
  } else if (h < 180.0) {
    rgb = float3(0.0, c, x);
  } else if (h < 240.0) {
    rgb = float3(0.0, x, c);
  } else if (h < 300.0) {
    rgb = float3(x, 0.0, c);
  } else {
    rgb = float3(c, 0.0, x);
  }
  return rgb + m;
}

float hueDistance(float a, float b) {
  float d = abs(a - b);
  return min(d, 360.0 - d);
}

half4 main(float2 xy) {
  half4 srcPx = src.eval(xy);
  float3 rgb = float3(srcPx.rgb);
  if (uFiltered < 0.5) {
    return srcPx;
  }

  float3 hsv = rgb2hsv(rgb);
  float hd = hueDistance(hsv.x, uHue);
  float hueMask = clamp((uRange + 10.0 - hd) / 10.0, 0.0, 1.0);
  float satMask = clamp((hsv.y - 0.18) / 0.1, 0.0, 1.0);
  float valMask = clamp((hsv.z - 0.08) / 0.08, 0.0, 1.0);
  float mask = hueMask * satMask * valMask;

  float3 boosted = hsv2rgb(float3(hsv.x, clamp(hsv.y * uStrength, 0.0, 1.0), hsv.z));
  float luma = 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b;
  float3 mixed = boosted * mask + float3(luma, luma, luma) * (1.0 - mask);
  mixed = (mixed - 0.5) * uContrast + 0.5;
  mixed = clamp(mixed, 0.0, 1.0);
  return half4(half3(mixed), srcPx.a);
}
`;

const compiled = Skia.RuntimeEffect.Make(COLOUR_POINT_SKSL);

if (!compiled) {
  throw new Error('Colour Point shader failed to compile.');
}

export const colourPointEffect = compiled;

export function shaderUniforms(settings: ColourPointSettings): number[] {
  return [
    settings.hue,
    settings.range,
    settings.strength,
    CONTRAST,
    settings.filtered ? 1 : 0,
  ];
}

export function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

export function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const maxc = Math.max(rn, gn, bn);
  const minc = Math.min(rn, gn, bn);
  const d = maxc - minc;
  let h = 0;
  if (d > 0.00001) {
    if (maxc === rn) {
      h = 60 * (((gn - bn) / d) % 6);
    } else if (maxc === gn) {
      h = 60 * ((bn - rn) / d + 2);
    } else {
      h = 60 * ((rn - gn) / d + 4);
    }
  }
  if (h < 0) h += 360;
  const s = maxc > 0.00001 ? d / maxc : 0;
  return { h, s, v: maxc };
}

export function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (h < 60) {
    rp = c;
    gp = x;
  } else if (h < 120) {
    rp = x;
    gp = c;
  } else if (h < 180) {
    gp = c;
    bp = x;
  } else if (h < 240) {
    gp = x;
    bp = c;
  } else if (h < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
  };
}

export function hueToCss(hue: number): string {
  const { r, g, b } = hsvToRgb(((hue % 360) + 360) % 360, 0.72, 0.86);
  return `rgb(${r}, ${g}, ${b})`;
}
