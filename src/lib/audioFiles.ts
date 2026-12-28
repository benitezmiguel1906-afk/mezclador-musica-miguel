import * as FileSystem from 'expo-file-system/legacy';
import { Paths } from 'expo-file-system';
import type { TrackItem } from './types';

const AUDIO_EXTS = ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'flac', 'opus'];

export function isAudioName(name: string): boolean {
  const ext = name.toLowerCase().split('.').pop() || '';
  return AUDIO_EXTS.includes(ext);
}

export function titleFromName(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || name;
}

/** Lista los archivos de audio de un Directory (SD autorizada por SAF). */
export async function listAudioInDirectory(dirUri: string): Promise<TrackItem[]> {
  const dir = new FileSystem.Directory(dirUri);
  const entries = await dir.listAsync();
  const items: TrackItem[] = [];
  for (const entry of entries) {
    const name = entry.name || '';
    if (!name || !isAudioName(name)) continue;
    items.push({
      id: entry.uri,
      title: titleFromName(name),
      uri: entry.uri,
      folderName: dir.name || 'Carpeta elegida',
    });
  }
  items.sort((a, b) => a.title.localeCompare(b.title, 'es'));
  return items;
}

/** Elige una carpeta con el selector del sistema (SAF). Devuelve su URI o null. */
export async function pickFolderAsync(): Promise<string | null> {
  const picked = await FileSystem.Directory.pickDirectoryAsync();
  if (!picked) return null;
  return picked.uri;
}

export function internalDirUri(): string {
  return Paths.document.uri;
}
