import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { AppScreen, VehicleRow, Button } from '@/components/ui';
import { getUser, useVehicles } from '@/api';
import { colors, fonts } from '@/theme';

// Figma: "Accelly home · Dark mobile"
export default function HomeScreen() {
  const user = getUser();
  const { vehicles, loading, error } = useVehicles();

  return (
    <AppScreen gap={24} edges={['top']}>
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
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 34, color: colors.white },
  description: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.app.textMuted },
  garageHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 22, lineHeight: 26, color: colors.white },
  error: { fontFamily: fonts.medium, fontSize: 14, color: '#FF8A80' },
});
