import React from 'react';
import { Pressable, StyleSheet, Text, ViewStyle } from 'react-native';

interface Props {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
  style?: ViewStyle;
}

/** Botón grande, etiquetado, pensado para TalkBack. */
export default function BigButton({ title, onPress, disabled, primary, style }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        primary ? styles.primary : styles.normal,
        pressed && !disabled ? styles.pressed : null,
        disabled ? styles.disabled : null,
        style,
      ]}
    >
      <Text style={[styles.text, primary ? styles.textPrimary : null]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 60,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
    borderWidth: 2,
    borderColor: '#334155',
  },
  normal: { backgroundColor: '#ffffff' },
  primary: { backgroundColor: '#1d4ed8', borderColor: '#1e3a8a' },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.45 },
  text: { fontSize: 20, fontWeight: '700', color: '#0f172a', textAlign: 'center' },
  textPrimary: { color: '#ffffff' },
});
