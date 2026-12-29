import { StyleSheet, View } from 'react-native';

import { colours } from '../theme';

type Props = {
  x: number;
  y: number;
  colour: string;
};

export function Pin({ x, y, colour }: Props) {
  return (
    <View pointerEvents="none" style={[styles.wrap, { left: x - 11, top: y - 28 }]}>
      <View style={[styles.head, { backgroundColor: colour }]} />
      <View style={styles.stem} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    width: 22,
    alignItems: 'center',
  },
  head: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colours.paper,
  },
  stem: {
    width: 2,
    height: 10,
    backgroundColor: colours.paper,
  },
});
