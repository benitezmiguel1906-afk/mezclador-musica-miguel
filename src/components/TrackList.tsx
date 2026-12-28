import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { TrackItem } from '../lib/types';

interface Props {
  tracks: TrackItem[];
  onSelect: (track: TrackItem) => void;
  selectedUri?: string | null;
}

function fmtDuration(sec?: number): string {
  if (!sec || !isFinite(sec)) return '';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function TrackList({ tracks, onSelect, selectedUri }: Props) {
  if (tracks.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText} accessibilityLiveRegion="polite">
          No hay música listada todavía. Elegí una carpeta de la SD o cargá la biblioteca.
        </Text>
      </View>
    );
  }
  return (
    <FlatList
      data={tracks}
      keyExtractor={(t) => t.id}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.title}${item.artist ? `, de ${item.artist}` : ''}${item.durationSec ? `, duración ${fmtDuration(item.durationSec)}` : ''}`}
          onPress={() => onSelect(item)}
          style={({ pressed }) => [
            styles.row,
            item.uri === selectedUri ? styles.selected : null,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
          <Text style={styles.sub} numberOfLines={1}>
            {item.artist ? `${item.artist} · ` : ''}{item.folderName} · {fmtDuration(item.durationSec)}
          </Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    marginVertical: 4,
    backgroundColor: '#ffffff',
  },
  selected: { borderColor: '#1d4ed8', backgroundColor: '#eff6ff' },
  pressed: { opacity: 0.7 },
  title: { fontSize: 19, fontWeight: '700', color: '#0f172a' },
  sub: { fontSize: 15, color: '#475569', marginTop: 2 },
  empty: { padding: 18 },
  emptyText: { fontSize: 17, color: '#334155' },
});
