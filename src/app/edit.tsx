import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Asset } from 'expo-asset';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  DEFAULT_HUE,
  DEFAULT_RANGE,
  DEFAULT_STRENGTH,
  hueToCss,
  rgbToHsv,
} from '../colour/effect';
import { processPhotoUri, samplePhotoUri } from '../colour/processPhoto';
import { saveToColourPointAlbum, sharePhoto } from '../colour/save';
import { FilteredPhoto } from '../components/FilteredPhoto';
import { Pin } from '../components/Pin';
import { SliderRow } from '../components/SliderRow';
import { colours } from '../theme';

function paramNumber(value: string | string[] | undefined, fallback: number): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = raw == null ? NaN : Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export default function EditScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    uri?: string;
    sample?: string;
    hue?: string;
    range?: string;
    strength?: string;
  }>();

  const [sampleUri, setSampleUri] = useState<string | null>(null);
  const [hue, setHue] = useState(paramNumber(params.hue, DEFAULT_HUE));
  const [range, setRange] = useState(paramNumber(params.range, DEFAULT_RANGE));
  const [strength, setStrength] = useState(paramNumber(params.strength, DEFAULT_STRENGTH));
  const [filtered, setFiltered] = useState(true);
  const [pin, setPin] = useState<{ x: number; y: number } | null>(null);
  const [pinColour, setPinColour] = useState(hueToCss(paramNumber(params.hue, DEFAULT_HUE)));
  const [note, setNote] = useState('Tap a colour to keep it.');

  useEffect(() => {
    if (params.sample !== '1') return;
    let cancelled = false;
    Asset.fromModule(require('../../assets/sample-s5.png'))
      .downloadAsync()
      .then((asset) => {
        if (!cancelled) setSampleUri(asset.localUri ?? asset.uri);
      })
      .catch(() => {
        if (!cancelled) setNote('Could not open the sample photo.');
      });
    return () => {
      cancelled = true;
    };
  }, [params.sample]);

  const uri = params.uri ?? sampleUri;
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState({ width: 1, height: 1 });
  const [savedUri, setSavedUri] = useState<string | null>(null);

  const settings = { hue, range, strength, filtered };

  const onTap = async (nx: number, ny: number, viewX: number, viewY: number) => {
    if (!uri) return;
    setPin({ x: viewX, y: viewY });
    const sampled = await samplePhotoUri(uri, nx, ny);
    if (!sampled) {
      setNote('Could not read that spot.');
      return;
    }
    const hsv = rgbToHsv(sampled.r, sampled.g, sampled.b);
    if (hsv.s < 0.12 || hsv.v < 0.08) {
      setNote('That spot has little colour. Try a stronger patch.');
      return;
    }
    setHue(Math.round(hsv.h));
    setPinColour(`rgb(${sampled.r}, ${sampled.g}, ${sampled.b})`);
    setFiltered(true);
    setNote('Colour kept. The rest of the photo is black and white.');
  };

  const exportPhoto = async () => {
    if (!uri) throw new Error('No photo is open.');
    if (savedUri) return savedUri;
    const processed = await processPhotoUri(uri, { hue, range, strength, filtered: true });
    setSavedUri(processed);
    return processed;
  };

  const onSave = async () => {
    setBusy(true);
    try {
      const processed = await exportPhoto();
      await saveToColourPointAlbum(processed);
      setNote('Saved to the Colour Point album.');
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Could not save that photo.');
    } finally {
      setBusy(false);
    }
  };

  const onShare = async () => {
    setBusy(true);
    try {
      const processed = await exportPhoto();
      await sharePhoto(processed);
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Could not share that photo.');
    } finally {
      setBusy(false);
    }
  };

  if (!uri) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.title}>Colour Point</Text>
        <Text style={styles.note}>
          {params.sample === '1' ? 'Opening the sample photo…' : 'No photo was selected.'}
        </Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.link}>Back to camera</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.link}>Camera</Text>
        </Pressable>
        <Text style={styles.title}>Gallery</Text>
        <Pressable onPress={() => setFiltered((value) => !value)}>
          <Text style={styles.link}>{filtered ? 'Filtered' : 'Colour'}</Text>
        </Pressable>
      </View>

      <View
        style={styles.stage}
        onLayout={(event) => {
          setStage({
            width: event.nativeEvent.layout.width,
            height: event.nativeEvent.layout.height,
          });
        }}
      >
        <FilteredPhoto
          uri={uri}
          settings={settings}
          width={stage.width}
          height={stage.height}
          onTap={onTap}
        />
        {pin ? <Pin x={pin.x} y={pin.y} colour={pinColour} /> : null}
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
            setSavedUri(null);
          }}
        />
        <SliderRow
          label="Range"
          value={range}
          min={8}
          max={80}
          display={`±${Math.round(range)}°`}
          onChange={(value) => {
            setRange(value);
            setSavedUri(null);
          }}
        />
        <SliderRow
          label="Strength"
          value={strength}
          min={1}
          max={2}
          display={strength.toFixed(2)}
          onChange={(value) => {
            setStrength(value);
            setSavedUri(null);
          }}
        />
        <View style={styles.actions}>
          <Pressable style={styles.action} onPress={onSave} disabled={busy}>
            {busy ? <ActivityIndicator color={colours.paper} /> : <Text style={styles.actionText}>Save</Text>}
          </Pressable>
          <Pressable style={styles.action} onPress={onShare} disabled={busy}>
            <Text style={styles.actionText}>Share</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colours.ink,
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: colours.paper,
    fontSize: 18,
    fontWeight: '600',
  },
  link: {
    color: colours.paper,
    fontSize: 15,
  },
  stage: {
    flex: 1,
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
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  action: {
    flex: 1,
    borderWidth: 1,
    borderColor: colours.paper,
    alignItems: 'center',
    paddingVertical: 12,
  },
  actionText: {
    color: colours.paper,
    fontSize: 15,
  },
});
