import { Album, Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';

const ALBUM = 'Colour Point';

export async function saveToColourPointAlbum(uri: string): Promise<void> {
  const permission = await requestPermissionsAsync(false, ['photo']);
  if (!permission.granted) {
    throw new Error('Photo access is needed to save into the Colour Point album.');
  }

  const asset = await Asset.create(uri);
  const existing = await Album.get(ALBUM);
  if (existing) {
    await existing.add(asset);
    return;
  }
  await Album.create(ALBUM, [asset], false);
}

export async function sharePhoto(uri: string): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'image/jpeg',
    dialogTitle: 'Share Colour Point photo',
  });
}
