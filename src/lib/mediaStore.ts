import { NativeModules, Platform } from 'react-native';
import type { TrackItem } from './types';

/**
 * Biblioteca del sistema vía MediaStore (módulo nativo propio, ver
 * modules/media-store). Si el módulo no está compilado en el build,
 * devuelve [] y la app sigue funcionando solo con carpetas SAF.
 */
interface MediaStoreNative {
  queryAudio: () => Promise<Array<{
    title: string; artist?: string; uri: string; folderName: string;
    durationSec?: number; sizeBytes?: number;
  }>>;
  requestPermission: () => Promise<boolean>;
}

const native: MediaStoreNative | undefined =
  NativeModules?.MiguelMediaStore as MediaStoreNative | undefined;

export function mediaStoreAvailable(): boolean {
  return Platform.OS === 'android' && !!native;
}

export async function requestMediaPermission(): Promise<boolean> {
  if (!native) return false;
  try { return await native.requestPermission(); } catch { return false; }
}

export async function querySystemAudio(): Promise<TrackItem[]> {
  if (!native) return [];
  const rows = await native.queryAudio();
  return rows
    .map((r, i) => ({
      id: r.uri || `sys-${i}`,
      title: r.title || 'Sin título',
      artist: r.artist,
      uri: r.uri,
      folderName: r.folderName || 'Biblioteca',
      durationSec: r.durationSec,
      sizeBytes: r.sizeBytes,
    }))
    .sort((a, b) => a.title.localeCompare(b.title, 'es'));
}
