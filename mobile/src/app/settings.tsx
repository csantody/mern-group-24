import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { AppScreen, BackLink, Button } from '@/components/ui';
import { colors, fonts } from '@/theme';
import { clearUser, getUser, useUnits, setUnits, Units } from '@/api';

// Not in Figma: account info, units, app version and sign out. Opened by tapping the profile circle.
export default function SettingsScreen() {
  const user = getUser();
  const savedUnits = useUnits();
  const [units, setLocalUnits] = useState<Units | null>(null); // null = use the saved value
  const current = units ?? savedUnits;

  const chooseUnits = async (u: Units) => {
    setLocalUnits(u);
    await setUnits(u);
  };

  return (
    <AppScreen gap={24} showHeader={false}>
      <BackLink label="Back" onPress={() => router.back()} />
      <Text style={styles.heading}>Settings</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Account</Text>
        <Row label="Name" value={user ? `${user.firstName} ${user.lastName}` : '—'} />
        <Row label="Username" value={user?.login ?? '—'} />
        <Row label="Email" value={user?.email ?? '—'} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Units</Text>
        <View style={styles.segment}>
          {(['imperial', 'metric'] as const).map((u) => (
            <Pressable key={u} onPress={() => chooseUnits(u)} style={[styles.segmentItem, current === u && styles.segmentActive]}>
              <Text style={[styles.segmentLabel, current === u && styles.segmentLabelActive]}>
                {u === 'imperial' ? 'Imperial' : 'Metric'}
              </Text>
              <Text style={styles.segmentSub}>{u === 'imperial' ? 'mph · lb · ft' : 'km/h · kg · m'}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>App</Text>
        <Row label="Version" value={Constants.expoConfig?.version ?? '—'} />
        <Row label="Server" value="accelly.helpoasis.org" />
      </View>
      <View style={{ gap: 12 }}>
        <Button
          label="Sign out"
          variant="secondary"
          onPress={async () => {
            await clearUser();
            router.dismissAll(); // close Settings and anything under it
            router.replace('/login');
          }}
        />
      </View>
    </AppScreen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 34, color: colors.white },
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.app.border,
    backgroundColor: colors.app.surface,
  },
  cardTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.white },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  segment: { flexDirection: 'row', gap: 8 },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.app.border,
    backgroundColor: colors.app.surfaceRaised,
  },
  segmentActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  segmentLabel: { fontFamily: fonts.semibold, fontSize: 14, color: colors.app.textMuted },
  segmentLabelActive: { color: colors.white },
  segmentSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.app.textSoft },
  rowLabel: { fontFamily: fonts.regular, fontSize: 13, color: colors.app.textMuted },
  rowValue: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.white, textAlign: 'right' },
});
