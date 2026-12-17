import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useUpdateCheck } from '../hooks/useUpdateCheck';
import { useTheme } from '../theme';

/**
 * Shows the update prompt on top of the app:
 *  - optional: "Update available" with Update / Later
 *  - force: a full-screen block with only an Update button (the app can't be used until updated)
 * Rules come from data/app-config.json (see useUpdateCheck).
 */
export function UpdateGate() {
  const { colors } = useTheme();
  const { decision, dismiss } = useUpdateCheck();
  if (decision.kind === 'none') return null;

  const force = decision.kind === 'force';
  const openStore = () => {
    Linking.openURL(decision.url).catch(() => {});
  };

  return (
    <Modal
      visible
      transparent={!force}
      animationType="fade"
      statusBarTranslucent
      // Android back button: closes the optional dialog, does nothing for a forced update.
      onRequestClose={force ? () => {} : dismiss}
    >
      <View style={[styles.backdrop, force ? { backgroundColor: colors.background } : styles.dim]}>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.iconWrap, { backgroundColor: colors.primary }]}>
            <Ionicons name={force ? 'alert-circle' : 'arrow-up-circle'} size={30} color={colors.primaryText} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            {force ? 'Update required' : 'Update available'}
          </Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            {force
              ? `This version of IPO Wala is no longer supported. Please update to version ${decision.latestVersion} to continue.`
              : `A new version (${decision.latestVersion}) of IPO Wala is available with the latest improvements.`}
          </Text>
          {decision.message ? (
            <Text style={[styles.message, { color: colors.text }]}>{decision.message}</Text>
          ) : null}
          <Pressable
            onPress={openStore}
            accessibilityRole="button"
            style={({ pressed }) => [styles.primaryBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}
          >
            <Text style={[styles.primaryText, { color: colors.primaryText }]}>Update now</Text>
          </Pressable>
          {force ? null : (
            <Pressable onPress={dismiss} accessibilityRole="button" style={styles.laterBtn}>
              <Text style={[styles.laterText, { color: colors.textMuted }]}>Later</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dim: { backgroundColor: 'rgba(0,0,0,0.55)' },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 22,
    alignItems: 'center',
  },
  iconWrap: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', marginTop: 14 },
  body: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 8 },
  message: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 10, fontWeight: '600' },
  primaryBtn: { alignSelf: 'stretch', borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 18 },
  primaryText: { fontSize: 15, fontWeight: '800' },
  laterBtn: { paddingVertical: 12, paddingHorizontal: 20, marginTop: 4 },
  laterText: { fontSize: 14, fontWeight: '700' },
});
