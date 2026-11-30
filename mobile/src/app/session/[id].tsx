import { useEffect, useMemo, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppScreen, BackLink } from '@/components/ui';
import { SpeedChart, ChartPoint } from '@/components/SpeedChart';
import { getVehicle, VehicleDoc, formatSessionDate, useUnits, formatWeight, formatSpeed, formatDistance, speedValue, speedUnit, launchLabel, analyzeSession, launchTime, formatLaunch } from '@/api';
import { colors, fonts } from '@/theme';

// Figma: "Accelly previous session · Dark mobile"
// A session lives inside its vehicle's document, so this screen needs both IDs.
export default function SessionDetailScreen() {
  const { id, vehicleId } = useLocalSearchParams<{ id: string; vehicleId: string }>();
  const units = useUnits();
  const [doc, setDoc] = useState<VehicleDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getVehicle(vehicleId)
      .then(setDoc)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load session'))
      .finally(() => setLoading(false));
  }, [vehicleId]);

  const s = doc?.sessions.find((x) => x.id === id);
  const vehicle = doc?.vehicle;

  // Horizontal g over time, smoothed with a 5-sample moving average (raw samples are noisy).
  // Samples are already calibrated: x/y = along the road, z = vertical.
  const points = useMemo<ChartPoint[]>(() => {
    if (!s) return [];
    const raw = s.samples.map((p) => Math.sqrt(p.x * p.x + p.y * p.y));
    return s.samples.map((p, i) => {
      const win = raw.slice(Math.max(0, i - 2), i + 3);
      return { t: p.t, v: win.reduce((a, b) => a + b, 0) / win.length };
    });
  }, [s]);

  // Speed, 0–60/0–100, distance and power, using the same math as the web app
  // (GPS speed when the run has it, otherwise estimated from the accelerometer)
  const stats = useMemo(() => (s && doc ? analyzeSession(s, doc.vehicle.weightWithDriver) : null), [s, doc]);
  const speedPoints = useMemo<ChartPoint[]>(
    () => (stats ? stats.speed.map((p) => ({ t: p.t, v: speedValue(p.kmh, units) })) : []),
    [stats, units],
  );

  if (loading) {
    return (
      <AppScreen>
        <ActivityIndicator color={colors.accent} />
      </AppScreen>
    );
  }

  if (!s) {
    return (
      <AppScreen>
        <BackLink label="Back to vehicle" height={44} onPress={() => router.back()} />
        <Text style={styles.note}>{error || 'Session not found.'}</Text>
      </AppScreen>
    );
  }

  return (
    <AppScreen>
      <View style={{ gap: 14 }}>
        <BackLink label="Back to vehicle" height={44} onPress={() => router.back()} />
        <View style={{ gap: 6 }}>
          <Text style={styles.title}>Session overview</Text>
          <View style={styles.meta}>
            <Text style={styles.metaVehicle}>{vehicle?.name ?? 'Vehicle'}</Text>
            <Text style={styles.metaDot}>·</Text>
            <Text style={styles.metaDate}>{formatSessionDate(s.startedAt)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <View style={{ gap: 5 }}>
            <Text style={styles.chartTitle}>Acceleration</Text>
            <Text style={styles.chartSub}>Horizontal g over time</Text>
          </View>
          <View style={{ gap: 2, alignItems: 'flex-end' }}>
            <Text style={styles.best}>{s.peakG.toFixed(2)} g</Text>
            <Text style={styles.bestSub}>Peak acceleration</Text>
          </View>
        </View>

        <SpeedChart points={points} unit="g" />

        <View style={styles.accelStats}>
          <AccelStat label="Duration" value={`${s.durationS.toFixed(1)} s`} />
          <AccelStat label="Peak g" value={`${s.peakG.toFixed(2)} g`} />
          <AccelStat label="Average g" value={`${s.avgG.toFixed(2)} g`} />
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <Text style={styles.sectionTitle}>Run statistics</Text>
        {stats && (
          <>
            <View style={styles.row}>
              <StatCard label={launchLabel(units)} value={formatLaunch(launchTime(stats, units))} />
              <StatCard label="Estimated wheel power" value={`${Math.round(stats.peakPowerHp)} hp`} />
            </View>
            <View style={styles.row}>
              <StatCard label="Top speed" value={formatSpeed(stats.topSpeedKmh, units)} />
              <StatCard label="Distance" value={formatDistance(stats.distanceM, units)} />
            </View>
            <Text style={styles.note}>
              {stats.fromGps ? 'Speed from GPS' : 'No GPS for this run, so speed is estimated from the accelerometer'} · not a dyno measurement.
            </Text>
          </>
        )}
        <View style={styles.row}>
          <StatCard label="Duration" value={`${s.durationS.toFixed(1)} s`} />
          <StatCard label="Samples saved" value={String(s.samples.length)} />
        </View>
        {speedPoints.length > 1 && (
          <View style={[styles.chartCard, { gap: 12 }]}>
            <Text style={styles.chartTitle}>Speed{stats && !stats.fromGps ? ' (estimated)' : ''}</Text>
            <SpeedChart points={speedPoints} unit={speedUnit(units)} />
          </View>
        )}
      </View>

      {vehicle && (
        <View style={{ gap: 12 }}>
          <View style={styles.setupHeader}>
            <Text style={styles.setupTitle}>Vehicle setup</Text>
            <Text style={styles.setupVehicle}>{vehicle.name}</Text>
          </View>
          <View style={[styles.row, { gap: 24 }]}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.weightLabel}>With driver</Text>
              <Text style={styles.weightValue}>{formatWeight(vehicle.weightWithDriver, units)}</Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.weightLabel}>Without driver</Text>
              <Text style={styles.weightValue}>{formatWeight(vehicle.weightWithoutDriver, units)}</Text>
            </View>
          </View>
          <Text style={styles.note}>Calibrated phone accelerometer · Not dyno measurements.</Text>
        </View>
      )}
    </AppScreen>
  );
}

function AccelStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.accelStat}>
      <Text style={styles.accelLabel}>{label}</Text>
      <Text style={styles.accelValue}>{value}</Text>
    </View>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 36, color: colors.white },
  meta: { flexDirection: 'row', gap: 8 },
  metaVehicle: { fontFamily: fonts.semibold, fontSize: 13, color: colors.accent },
  metaDot: { fontFamily: fonts.regular, fontSize: 13, color: colors.accent },
  metaDate: { fontFamily: fonts.regular, fontSize: 13, color: colors.app.textMuted },

  chartCard: { gap: 18, paddingHorizontal: 18, paddingVertical: 20, borderRadius: 20, backgroundColor: colors.app.chartBg },
  chartHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chartTitle: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 22, color: colors.white },
  chartSub: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 14, color: colors.accent },
  best: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 35, color: colors.white },
  bestSub: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 13, color: colors.accent },
  accelStats: { flexDirection: 'row', gap: 10 },
  accelStat: { flex: 1, gap: 5, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(166,224,250,0.2)' },
  accelLabel: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 13, color: colors.accent },
  accelValue: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 25, color: colors.white },

  sectionTitle: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 23, color: colors.white },
  row: { flexDirection: 'row', gap: 12 },
  statCard: {
    flex: 1,
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.app.statBorder,
    backgroundColor: colors.app.statCard,
  },
  statLabel: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 14, color: colors.app.textMuted },
  statValue: { fontFamily: fonts.semibold, fontSize: 22, lineHeight: 29, color: colors.white },

  setupHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  setupTitle: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.white },
  setupVehicle: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 17, color: colors.accent },
  weightLabel: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.app.textMuted },
  weightValue: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.white },
  note: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 14, color: colors.app.textMuted },
});
