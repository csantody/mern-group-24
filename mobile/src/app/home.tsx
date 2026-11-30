import { useState } from 'react';
import { View, Text, ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { AppScreen, VehicleRow, Button, SessionRow } from '@/components/ui';
import { getUser, useVehicles, useUnits, formatSessionDate, analyzeSession, launchTime, formatLaunch, launchLabel } from '@/api';
import { colors, fonts } from '@/theme';

// Figma: "Accelly home · Dark mobile"
export default function HomeScreen() {
  const user = getUser();
  const { vehicles, loading, error } = useVehicles();

  const units = useUnits();
  const [showAll, setShowAll] = useState(false);

  // Sessions across every vehicle, newest first (replaces the old Sessions tab)
  const allSessions = vehicles
    .flatMap((doc) =>
      doc.sessions.map((s) => ({ ...s, vehicleId: doc._id, vehicleName: doc.vehicle.name, massKg: doc.vehicle.weightWithDriver })),
    )
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  const recentSessions = showAll ? allSessions : allSessions.slice(0, 3);

  return (
    <AppScreen gap={24}>
      <View style={{ gap: 8 }}>
        <Text style={styles.heading}>Welcome back{user ? `, ${user.firstName}` : ''}</Text>
        <Text style={styles.description}>Open a vehicle to view its weights and start a session.</Text>
      </View>

      <View style={styles.garageHeading}>
        <Text style={styles.sectionTitle}>Your garage</Text>
        {!loading &&(
          <Text style={styles.description}>
            {vehicles.length} {vehicles.length === 1 ? 'vehicle' : 'vehicles'}
          </Text>
        )}
        
      </View>

      <View style={{ gap: 12 }}>
        {loading && <ActivityIndicator color={colors.accent} />}
        {!!error && <Text style={styles.error}>{error}</Text>}
        {!loading && !error && vehicles.length === 0 && (
          <Text style={styles.description}>No vehicles yet. Add your first one below.</Text>
        )}

        {vehicles.map((doc) => (
          <VehicleRow
            key={doc._id}
            name={doc.vehicle.name}
            onPress={() => router.push({ pathname: '/vehicle/[id]', params: { id: doc._id } })}
          />
        ))}
        <Button
          label="Add vehicle"
          variant="secondary"
          icon={<Plus size={18} color={colors.white} strokeWidth={1.7} />}
          onPress={() => router.push('/vehicle/new')}
        />
      </View>

      {recentSessions.length > 0 && (
        <View style={{ gap: 12 }}>
          <View style={styles.garageHeading}>
            <Text style={styles.sectionTitle}>Recent sessions</Text>
            {allSessions.length > 3 && (
              <Pressable onPress={() => setShowAll(!showAll)} hitSlop={8}>
                <Text style={styles.viewAll}>{showAll ? 'Show less' : `View all ${allSessions.length} →`}</Text>
              </Pressable>
            )}
          </View>
          <View style={{ gap: 10 }}>
            {recentSessions.map((s) => {
              const stats = analyzeSession(s, s.massKg);
              return (
                <SessionRow
                  key={s.id}
                  title={s.vehicleName}
                  subtitle={formatSessionDate(s.startedAt)}
                  extraValue={formatLaunch(launchTime(stats, units))}
                  extraLabel={launchLabel(units)}
                  value={`${Math.round(stats.peakPowerHp)} hp`}
                  valueLabel="Est. wheel"
                  onPress={() => router.push({ pathname: '/session/[id]', params: { id: s.id, vehicleId: s.vehicleId } })}
                />
              );
            })}
          </View>
          <Text style={styles.description}>Estimated from your phone’s sensors · not a dyno measurement.</Text>
        </View>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 34, color: colors.white },
  description: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.app.textMuted },
  garageHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 22, lineHeight: 26, color: colors.white },
  error: { fontFamily: fonts.medium, fontSize: 14, color: '#FF8A80' },
  viewAll: { fontFamily: fonts.semibold, fontSize: 13, color: colors.accent },
});
