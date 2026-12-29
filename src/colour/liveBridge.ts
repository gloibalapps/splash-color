import { createSynchronizable } from 'react-native-worklets';

import { DEFAULT_SETTINGS, type ColourPointSettings } from './effect';

export type SampleRequest = {
  nx: number;
  ny: number;
  token: number;
};

export const liveSettings = createSynchronizable<ColourPointSettings>({ ...DEFAULT_SETTINGS });

export const sampleRequest = createSynchronizable<SampleRequest | null>(null);

let activeSampleToken = 0;

export function nextSampleToken(): number {
  activeSampleToken += 1;
  return activeSampleToken;
}

export function isActiveSampleToken(token: number): boolean {
  return token === activeSampleToken;
}
