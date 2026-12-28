import { requireNativeModule, Platform } from 'expo-modules-core';

export interface SystemAudioRow {
  title: string;
  artist?: string;
  uri: string;
  folderName: string;
  durationSec?: number;
  sizeBytes?: number;
}

export interface MiguelMediaStoreModule {
  queryAudio: () => Promise<SystemAudioRow[]>;
  requestPermission: () => Promise<boolean>;
}

const mod: MiguelMediaStoreModule =
  Platform.OS === 'android'
    ? requireNativeModule<MiguelMediaStoreModule>('MiguelMediaStore')
    : ({} as MiguelMediaStoreModule);

export default mod;
