import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { AppScreen, SessionRow } from '@/components/ui';
import { useVehicles, formatSessionDate } from '@/api';
import { colors, fonts } from '@/theme';

// Not in Figma: every session from every vehicle, using the "Recent session" row from Vehicle detail
export default function SessionsScreen() {
  const { vehicles, loading, error } = useVehicles();

  // Every session from every car, newest first
  const sessions = vehicles
    .flatMap((doc) => doc.sessions.map((s) => ({ ...s, vehicleId: doc._id, vehicleName: doc.vehicle.name })))
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));

  return (
    <AppScreen gap={24} edges={['top']}>
      <View style={styles.headingRow}>
        <Text style={styles.heading}>Sessions</Text>
        {!loading && (
          <Text style={styles.description}>
            {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
          </Text>
        )}
      </View>
      <View style={{ gap: 10 }}>
        {loading && <ActivityIndicator color={colors.accent} />}
        {!!error && <Text style={styles.error}>{error}</Text>}
        {!loading && !error && sessions.length === 0 && (
          <Text style={styles.description}>No sessions yet. Open a vehicle and tap Start session.</Text>
        )}

        {sessions.map((s) => (
                    <SessionRow
            key={s.id}
            title={`${s.vehicleName} · ${formatSessionDate(s.startedAt)}`}
            subtitle={`Peak ${s.peakG.toFixed(2)} g · Avg ${s.avgG.toFixed(2)} g`}
            value={`${s.durationS.toFixed(1)} s`}
            valueLabel="duration"
            onPress={() => router.push({ pathname: '/session/[id]', params: { id: s.id, vehicleId: s.vehicleId } })}
          />
        ))}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 34, color: colors.white },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  description: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.app.textMuted },
  error: { fontFamily: fonts.medium, fontSize: 14, color: '#FF8A80' },
});
