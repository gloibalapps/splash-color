import { useMemo, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';

import { colours } from '../theme';

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  display: string;
  onChange: (value: number) => void;
  hueTrack?: boolean;
};

const HUE_STOPS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360];

function hueColour(hue: number): string {
  const h = ((hue % 360) + 360) % 360;
  const s = 0.78;
  const v = 0.9;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return `rgb(${Math.round((r + m) * 255)}, ${Math.round((g + m) * 255)}, ${Math.round((b + m) * 255)})`;
}

export function SliderRow({ label, value, min, max, display, onChange, hueTrack }: Props) {
  const [trackWidth, setTrackWidth] = useState(1);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => {
          const ratio = Math.max(0, Math.min(1, event.nativeEvent.locationX / trackWidth));
          onChange(min + ratio * (max - min));
        },
        onPanResponderMove: (event) => {
          const ratio = Math.max(0, Math.min(1, event.nativeEvent.locationX / trackWidth));
          onChange(min + ratio * (max - min));
        },
      }),
    [max, min, onChange, trackWidth],
  );

  const ratio = (value - min) / (max - min);

  return (
    <View style={styles.row}>
      <View style={styles.labels}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{display}</Text>
      </View>
      <View
        style={styles.trackHit}
        onLayout={(event) => {
          setTrackWidth(Math.max(1, event.nativeEvent.layout.width));
        }}
        {...responder.panHandlers}
      >
        {hueTrack ? (
          <View style={styles.hueTrack}>
            {HUE_STOPS.slice(0, -1).map((stop, index) => (
              <View
                key={stop}
                style={[styles.hueStop, { backgroundColor: hueColour((stop + HUE_STOPS[index + 1]) / 2) }]}
              />
            ))}
          </View>
        ) : (
          <View style={styles.track} />
        )}
        <View style={[styles.thumb, { left: `${Math.max(0, Math.min(1, ratio)) * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 6,
  },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  label: {
    color: colours.paper,
    fontSize: 13,
    letterSpacing: 0.3,
  },
  value: {
    color: colours.muted,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  trackHit: {
    height: 28,
    justifyContent: 'center',
  },
  track: {
    height: 3,
    backgroundColor: colours.line,
  },
  hueTrack: {
    height: 8,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  hueStop: {
    flex: 1,
  },
  thumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    marginLeft: -8,
    borderRadius: 8,
    backgroundColor: colours.paper,
    borderWidth: 1,
    borderColor: colours.ink,
  },
});
