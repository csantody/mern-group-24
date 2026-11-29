import { useEffect, useRef, useState } from 'react';
import { View, Text, Modal, Pressable, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Accelerometer } from 'expo-sensors';
import { AppScreen, AppMark, BackLink, Button, MetricCard, MetricRow } from '@/components/ui';
import { colors, fonts } from '@/theme';
import { SensorReading, saveSession, toApiSamples } from '@/api';

// ------------------------------------------------------------
// Calibration: during the 3-2-1 countdown the phone sits still, so the average reading
// is gravity. From it we build a "road frame": n = up/down (gravity), u and v = two
// horizontal directions. Every sample is then stored as (reading − gravity) in that
// frame, so x/y = acceleration along the road and z = vertical, at any mount angle.
// ------------------------------------------------------------
type Vec = { x: number; y: number; z: number };
type RoadFrame = { g: Vec; u: Vec; v: Vec; n: Vec };

const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y + a.z * b.z;
const scale = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const cross = (a: Vec, b: Vec): Vec => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });

// Phone lying flat: gravity on +Z
const FLAT_FRAME: RoadFrame = { g: { x: 0, y: 0, z: 1 }, u: { x: 1, y: 0, z: 0 }, v: { x: 0, y: 1, z: 0 }, n: { x: 0, y: 0, z: 1 } };

function makeRoadFrame(sum: Vec & { count: number }): RoadFrame {
  if (sum.count < 10) return FLAT_FRAME; // not enough readings to calibrate
  const g = scale(sum, 1 / sum.count);
  const len = Math.sqrt(dot(g, g));
  if (len < 0.5) return FLAT_FRAME; // nonsense reading, fall back
  const n = scale(g, 1 / len);
  // Any vector not parallel to gravity, made perpendicular to it → first horizontal axis
  const ref = Math.abs(n.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const r = { x: ref.x - dot(ref, n) * n.x, y: ref.y - dot(ref, n) * n.y, z: ref.z - dot(ref, n) * n.z };
  const u = scale(r, 1 / Math.sqrt(dot(r, r)));
  const v = cross(n, u); // second horizontal axis
  return { g, u, v, n };
}

// Figma: "Accelly session · Dark mobile"
export default function LiveSessionScreen() {
  const { vehicleId } = useLocalSearchParams<{ vehicleId?: string }>();

  const [recording, setRecording] = useState(false);
  const [elapsedS, setElapsedS] = useState(0);
  const [peakG, setPeakG] = useState(0);
  const [avgG, setAvgG] = useState(0);
  const [sampleCount, setSampleCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState<number | null>(null); // 3, 2, 1, 0 (= GO!), null = hidden

  const samplesRef = useRef<SensorReading[]>([]);
  const recordingRef = useRef(false);
  const startTimeRef = useRef(0);
  const peakRef = useRef(0);
  const sumRef = useRef(0);
  const calibratingRef = useRef(false);
  const calibSumRef = useRef({ x: 0, y: 0, z: 0, count: 0 });
  const frameRef = useRef<RoadFrame>(FLAT_FRAME);
  const soft = colors.app.textSoft;

  useEffect(() => {
    // 20 Hz: plenty for a car's acceleration, and a run of up to ~50 s fits the API's 1000-sample limit
    // without thinning (longer runs are thinned evenly by toApiSamples)
    Accelerometer.setUpdateInterval(50);
    const sub = Accelerometer.addListener((r) => {
      // During the countdown: add up readings to find gravity
      if (calibratingRef.current) {
        const c = calibSumRef.current;
        c.x += r.x;
        c.y += r.y;
        c.z += r.z;
        c.count += 1;
        return;
      }
      if (!recordingRef.current) return;

      // Remove gravity, then express the reading in the road frame
      const f = frameRef.current;
      const lin = { x: r.x - f.g.x, y: r.y - f.g.y, z: r.z - f.g.z };
      const x = dot(lin, f.u);
      const y = dot(lin, f.v);
      const z = dot(lin, f.n);

      const now = Date.now();
      samplesRef.current.push({ timestamp: now, x, y, z });

      // Horizontal (along-the-road) acceleration
      const g = Math.sqrt(x * x + y * y);
      if (g > peakRef.current) peakRef.current = g;
      sumRef.current += g;

      const n = samplesRef.current.length;
      setPeakG(peakRef.current);
      setAvgG(sumRef.current / n);
      setSampleCount(n);
      setElapsedS((now - startTimeRef.current) / 1000);
    });
    return () => sub.remove();
  }, []);

  // Countdown: 3 → 2 → 1 → GO! (calibrates while counting, starts recording on GO)
  useEffect(() => {
    if (countdown === null) return;
    if (countdown > 0) {
      const t = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(t);
    }
    // GO!
    calibratingRef.current = false;
    frameRef.current = makeRoadFrame(calibSumRef.current);
    startRecording();
    const t = setTimeout(() => setCountdown(null), 700); // let "GO!" show briefly
    return () => clearTimeout(t);
  }, [countdown]);

  const startCountdown = () => {
    setError('');
    calibSumRef.current = { x: 0, y: 0, z: 0, count: 0 };
    calibratingRef.current = true;
    setCountdown(3);
  };

  const cancelCountdown = () => {
    if (countdown === null || countdown === 0) return; // already recording
    calibratingRef.current = false;
    setCountdown(null);
  };

  const startRecording = () => {
    setError('');
    samplesRef.current = [];
    peakRef.current = 0;
    sumRef.current = 0;
    setPeakG(0);
    setAvgG(0);
    setSampleCount(0);
    setElapsedS(0);
    startTimeRef.current = Date.now();
    recordingRef.current = true;
    setRecording(true);
  };

  // Stop recording and save the run to this vehicle (POST /api/vehicles/:id/sessions)
  const stopRecording = async () => {
    recordingRef.current = false;
    setRecording(false);

    const readings = samplesRef.current;
    if (!vehicleId) return setError('No vehicle selected. Go back and start the session from a vehicle.');
    if (readings.length < 2) return setError('Run was too short to save.');

    setSaving(true);
    try {
      await saveSession(vehicleId, {
        startedAt: new Date(startTimeRef.current).toISOString(),
        durationS: (readings[readings.length - 1].timestamp - readings[0].timestamp) / 1000,
        peakG: peakRef.current,
        avgG: sumRef.current / readings.length,
        samples: toApiSamples(readings), // converts to seconds-since-start, max 1000 samples
      });
      router.back(); // Vehicle detail reloads and shows the new session at the top
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save session');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen showHeader={false} gap={10} contentStyle={{ paddingTop: 12, paddingBottom: 8 }}>
      <BackLink label="Back to vehicle" variant="plain" height={32} onPress={() => router.back()} />

      <View style={styles.header}>
        <View style={styles.identity}>
          <AppMark />
          <Text style={styles.title}>Session</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{saving ? 'Saving' : recording ? 'Recording' : 'Ready'}</Text>
        </View>
      </View>

      <View style={styles.overview}>
        <View style={styles.runCard}>
          <View style={styles.runRange}>
            <Text style={styles.runLabel}>Current run</Text>
            <Text style={styles.runRangeValue}>{sampleCount} samples</Text>
          </View>
          <Text style={styles.runTime}>{elapsedS.toFixed(1)} s</Text>
          <View style={styles.runMetrics}>
            <View style={styles.runMetric}>
              <Text style={styles.runMetricLabel}>Peak g</Text>
              <Text style={styles.runMetricValue}>{peakG.toFixed(2)} g</Text>
            </View>
            <View style={styles.runMetric}>
              <Text style={styles.runMetricLabel}>Avg g</Text>
              <Text style={styles.runMetricValue}>{avgG.toFixed(2)} g</Text>
            </View>
          </View>
        </View>

        <MetricRow>
          <MetricCard label="Rolling average" value={`${avgG.toFixed(2)} g`} labelColor={soft} />
          <MetricCard label="Best run" value="—" labelColor={soft} />
        </MetricRow>
        <MetricRow>
          <MetricCard label="Estimated HP" value="—" labelColor={soft} />
          <MetricCard label="Estimated Torque" value="—" labelColor={soft} />
        </MetricRow>
        <MetricRow>
          <MetricCard label="Top speed" value="—" labelColor={soft} />
          <MetricCard label="Distance" value="—" labelColor={soft} />
        </MetricRow>
      </View>

      <View style={styles.action}>
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Button
          label={saving ? 'Saving…' : recording ? 'Stop & save' : 'Start session'}
          size="lg"
          onPress={recording ? stopRecording : startCountdown}
          disabled={saving || (countdown !== null && !recording)}
          style={recording ? { backgroundColor: '#D1342F' } : undefined}
        />
        <Text style={styles.disclosure}>Calibrates during the countdown · Keep the phone still until GO!</Text>
      </View>

      {/* Full-screen 3-2-1-GO! countdown. Tap to cancel before GO. */}
      <Modal visible={countdown !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={cancelCountdown}>
        <Pressable style={styles.overlay} onPress={cancelCountdown}>
          <Text style={[styles.countdown, countdown === 0 && styles.go]}>{countdown === 0 ? 'GO!' : countdown}</Text>
          {countdown !== 0 && (
            <>
              <Text style={styles.overlayText}>Hold still · calibrating</Text>
              <Text style={styles.overlayHint}>Tap to cancel</Text>
            </>
          )}
        </Pressable>
      </Modal>
    </AppScreen>
  );
}

const white80 = 'rgba(255,255,255,0.8)';

const styles = StyleSheet.create({
  header: { height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.semibold, fontSize: 20, color: colors.white },
  badge: { backgroundColor: colors.app.badge, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  badgeText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.accent },
  error: { fontFamily: fonts.medium, fontSize: 14, color: '#FF8A80', textAlign: 'center' },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: 'rgba(8,35,77,0.95)' },
  countdown: { fontFamily: fonts.extrabold, fontSize: 160, lineHeight: 180, color: colors.white },
  go: { color: colors.accent },
  overlayText: { fontFamily: fonts.medium, fontSize: 16, color: colors.app.textMuted },
  overlayHint: { fontFamily: fonts.regular, fontSize: 13, color: colors.app.textMuted, marginTop: 24 },
  overview: { gap: 12, paddingTop: 20 },
  runCard: { height: 228, gap: 16, paddingHorizontal: 22, paddingVertical: 16, borderRadius: 26, backgroundColor: colors.primary },
  runRange: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  runLabel: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 18, color: white80 },
  runRangeValue: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18, color: colors.white },
  runTime: { fontFamily: fonts.semibold, fontSize: 64, lineHeight: 72, color: colors.white },
  runMetrics: { flexDirection: 'row', gap: 12 },
  runMetric: { flex: 1, height: 74, gap: 5, padding: 12, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)' },
  runMetricLabel: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 16, color: white80 },
  runMetricValue: { fontFamily: fonts.semibold, fontSize: 22, lineHeight: 27, color: colors.white },
  action: { gap: 12, paddingTop: 16 },
  disclosure: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.app.textSoft, textAlign: 'center' },
});
