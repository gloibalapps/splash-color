import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { saveToColourPointAlbum, sharePhoto } from '../colour/save';
import { colours } from '../theme';

export default function ResultScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ uri?: string; saved?: string }>();
  const uri = Array.isArray(params.uri) ? params.uri[0] : params.uri;
  const [note, setNote] = useState(
    params.saved === '1' ? 'Saved to the Colour Point album.' : 'Photo ready.',
  );
  const [busy, setBusy] = useState(false);

  const onSave = async () => {
    if (!uri) return;
    setBusy(true);
    try {
      await saveToColourPointAlbum(uri);
      setNote('Saved to the Colour Point album.');
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Could not save that photo.');
    } finally {
      setBusy(false);
    }
  };

  const onShare = async () => {
    if (!uri) return;
    setBusy(true);
    try {
      await sharePhoto(uri);
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Could not share that photo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.link}>Camera</Text>
        </Pressable>
        <Text style={styles.title}>Colour Point</Text>
        <View style={{ width: 64 }} />
      </View>
      {uri ? <Image source={{ uri }} style={styles.photo} resizeMode="contain" /> : null}
      <Text style={styles.note}>{note}</Text>
      <View style={styles.actions}>
        <Pressable style={styles.action} onPress={onSave} disabled={busy || !uri}>
          <Text style={styles.actionText}>Save</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={onShare} disabled={busy || !uri}>
          <Text style={styles.actionText}>Share</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colours.ink,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    color: colours.paper,
    fontSize: 18,
    fontWeight: '600',
  },
  link: {
    color: colours.paper,
    fontSize: 15,
    width: 64,
  },
  photo: {
    flex: 1,
    width: '100%',
    backgroundColor: '#000',
  },
  note: {
    color: colours.muted,
    fontSize: 13,
    marginTop: 12,
    marginBottom: 12,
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
