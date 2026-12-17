import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

const PADDING = 3;

/** Pill-shaped tab switch with a sliding indicator. Meant to sit on the coloured header. */
export function PillTabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));

  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const itemWidth = width > 0 ? (width - PADDING * 2) / options.length : 0;

  useEffect(() => {
    if (!itemWidth) return;
    Animated.timing(x, {
      toValue: index * itemWidth,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [index, itemWidth, x]);

  return (
    <View
      style={[styles.track, { backgroundColor: 'rgba(255,255,255,0.18)' }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {itemWidth ? (
        <Animated.View
          style={[styles.indicator, { width: itemWidth, transform: [{ translateX: x }] }]}
          pointerEvents="none"
        />
      ) : null}
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={styles.item}
          >
            <Text style={[styles.label, { color: active ? colors.header : 'rgba(255,255,255,0.88)' }]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 999, padding: PADDING },
  indicator: {
    position: 'absolute',
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  item: { flex: 1, paddingVertical: 9, alignItems: 'center' },
  label: { fontSize: 13, fontWeight: '700' },
});
