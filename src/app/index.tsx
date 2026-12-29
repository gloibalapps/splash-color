import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useIsFocused } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CommonResolutions,
  useCameraPermission,
  usePhotoOutput,
} from 'react-native-vision-camera';
import { SkiaCamera, type SkiaCameraRef } from 'react-native-vision-camera-skia';

import { makeOnFrame } from '../camera/onFrame';
import {
  DEFAULT_HUE,
  DEFAULT_RANGE,
  DEFAULT_STRENGTH,
  hueToCss,
  rgbToHsv,
} from '../colour/effect';
import { isActiveSampleToken, liveSettings, nextSampleToken, sampleRequest } from '../colour/liveBridge';
import { processPhotoUri } from '../colour/processPhoto';
import { saveToColourPointAlbum } from '../colour/save';
import { Pin } from '../components/Pin';
import { SliderRow } from '../components/SliderRow';
import { colours } from '../theme';

export default function CameraScreen() {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const cameraRef = useRef<SkiaCameraRef>(null);
  const { hasPermission, requestPermission } = useCameraPermission();
  const photoOutput = usePhotoOutput({
    targetResolution: CommonResolutions.UHD_4_3,
    quality: 0.95,
    qualityPrioritization: 'quality',
  });

  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [hue, setHue] = useState(DEFAULT_HUE);
  const [range, setRange] = useState(DEFAULT_RANGE);
  const [strength, setStrength] = useState(DEFAULT_STRENGTH);
  const [filtered, setFiltered] = useState(true);
  const [pin, setPin] = useState<{ x: number; y: number } | null>(null);
  const [pinColour, setPinColour] = useState(hueToCss(DEFAULT_HUE));
  const [note, setNote] = useState('Tap a colour to keep it.');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!hasPermission) {
      requestPermission();
    }
  }, [hasPermission, requestPermission]);

  useEffect(() => {
    liveSettings.setBlocking({ hue, range, strength, filtered });
  }, [hue, range, strength, filtered]);

  const onSample = useCallback((r: number, g: number, b: number, token: number) => {
    if (!isActiveSampleToken(token)) {
      return;
    }
    const hsv = rgbToHsv(r, g, b);
    if (hsv.s < 0.12 || hsv.v < 0.08) {
      setNote('That spot has little colour. Try a stronger patch.');
      return;
    }
    setHue(Math.round(hsv.h));
    setPinColour(`rgb(${r}, ${g}, ${b})`);
    setFiltered(true);
    setNote('Colour kept. The rest of the frame is black and white.');
  }, []);

  const onFrame = useMemo(() => makeOnFrame(onSample), [onSample]);

  const onPreviewPress = (x: number, y: number) => {
    const camera = cameraRef.current;
    if (!camera) {
      return;
    }
    const point = camera.convertViewPointToNormalizedPoint({ x, y });
    sampleRequest.setBlocking({
      nx: Math.max(0, Math.min(1, point.x)),
      ny: Math.max(0, Math.min(1, point.y)),
      token: nextSampleToken(),
    });
    setPin({ x, y });
  };

  const takePhoto = async () => {
    if (busy) return;
    setBusy(true);
    setNote('Saving the full-resolution photo…');
    try {
      const photo = await photoOutput.capturePhotoToFile({ flashMode: 'off' }, {});
      const uri = await processPhotoUri(
        photo.filePath,
        { hue, range, strength, filtered: true },
        photo.orientation,
        photo.isMirrored,
      );
      await saveToColourPointAlbum(uri);
      router.push({ pathname: '/result', params: { uri, saved: '1' } });
      setNote('Saved to the Colour Point album.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save that photo.';
      setNote(message);
    } finally {
      setBusy(false);
    }
  };

  const openGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
    });
    if (result.canceled || !result.assets[0]) {
      return;
    }
    router.push({
      pathname: '/edit',
      params: {
        uri: result.assets[0].uri,
        hue: String(hue),
        range: String(range),
        strength: String(strength),
      },
    });
  };

  if (!hasPermission) {
    return (
      <View style={[styles.permission, { paddingTop: insets.top + 24 }]}>
        <Text style={styles.title}>Colour Point</Text>
        <Text style={styles.permissionCopy}>
          The camera is needed for the live colour preview.
        </Text>
        <Pressable style={styles.permissionButton} onPress={() => requestPermission()}>
          <Text style={styles.permissionButtonText}>Allow camera</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.preview}>
        <SkiaCamera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={facing}
          isActive={focused && !busy}
          outputs={[photoOutput]}
          pixelFormat="yuv"
          enablePhysicalBufferRotation
          onFrame={onFrame}
        />
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={(event) => onPreviewPress(event.nativeEvent.locationX, event.nativeEvent.locationY)}
        />
        {pin ? <Pin x={pin.x} y={pin.y} colour={pinColour} /> : null}

        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <Text style={styles.title}>Colour Point</Text>
          <View style={styles.topActions}>
            <Pressable
              style={[styles.chip, filtered ? styles.chipOn : null]}
              onPress={() => setFiltered((value) => !value)}
            >
              <Text style={styles.chipText}>{filtered ? 'Filtered' : 'Colour'}</Text>
            </Pressable>
            <Pressable
              style={styles.chip}
              onPress={() => setFacing((value) => (value === 'back' ? 'front' : 'back'))}
            >
              <Text style={styles.chipText}>{facing === 'back' ? 'Front' : 'Back'}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={[styles.panel, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Text style={styles.note}>{note}</Text>
        <SliderRow
          label="Hue"
          value={hue}
          min={0}
          max={360}
          display={`${Math.round(hue)}°`}
          hueTrack
          onChange={(value) => {
            setHue(value);
            setPinColour(hueToCss(value));
          }}
        />
        <SliderRow
          label="Range"
          value={range}
          min={8}
          max={80}
          display={`±${Math.round(range)}°`}
          onChange={setRange}
        />
        <SliderRow
          label="Strength"
          value={strength}
          min={1}
          max={2}
          display={strength.toFixed(2)}
          onChange={setStrength}
        />

        <View style={styles.shutterRow}>
          <Pressable style={styles.sideButton} onPress={openGallery}>
            <Text style={styles.sideButtonText}>Gallery</Text>
          </Pressable>
          <Pressable style={styles.shutter} onPress={takePhoto} disabled={busy}>
            {busy ? <ActivityIndicator color={colours.ink} /> : <View style={styles.shutterInner} />}
          </Pressable>
          <Pressable
            style={styles.sideButton}
            onPress={() =>
              router.push({
                pathname: '/edit',
                params: {
                  sample: '1',
                  hue: String(hue),
                  range: String(range),
                  strength: String(strength),
                },
              })
            }
          >
            <Text style={styles.sideButtonText}>Sample</Text>
          </Pressable>
        </View>
        <Text style={styles.footnote}>Filtered video recording is not in this build.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colours.ink,
  },
  preview: {
    flex: 1,
    backgroundColor: '#000',
  },
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: colours.paper,
    fontSize: 22,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  topActions: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: colours.paper,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(20, 18, 16, 0.72)',
  },
  chipOn: {
    backgroundColor: 'rgba(243, 235, 221, 0.16)',
  },
  chipText: {
    color: colours.paper,
    fontSize: 13,
  },
  panel: {
    backgroundColor: colours.panel,
    borderTopWidth: 1,
    borderTopColor: colours.line,
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
  },
  note: {
    color: colours.muted,
    fontSize: 13,
  },
  shutterRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sideButton: {
    width: 84,
    alignItems: 'center',
    paddingVertical: 10,
  },
  sideButtonText: {
    color: colours.paper,
    fontSize: 15,
  },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: colours.shutter,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colours.shutter,
  },
  footnote: {
    color: colours.faint,
    fontSize: 12,
    textAlign: 'center',
  },
  permission: {
    flex: 1,
    backgroundColor: colours.ink,
    paddingHorizontal: 24,
    gap: 16,
  },
  permissionCopy: {
    color: colours.muted,
    fontSize: 16,
    lineHeight: 22,
  },
  permissionButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colours.paper,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  permissionButtonText: {
    color: colours.paper,
    fontSize: 15,
  },
});
