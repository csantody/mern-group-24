import { useEffect, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, Alert, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, ImagePlus, Trash2 } from 'lucide-react-native';
import { AppScreen, TextField, Button } from '@/components/ui';
import { getUser, getVehicle, createVehicle, updateVehicle, deleteVehicle, VehicleDoc, useUnits, weightUnit, kgToDisplay, displayToKg } from '@/api';
import { colors, fonts } from '@/theme';

// Figma: "Accelly add vehicle · Dark mobile"
// Also used for editing: /vehicle/new?id=<vehicle _id> loads the car and pre-fills the form.
export default function AddVehicleScreen() {
  const units = useUnits();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [existing, setExisting] = useState<VehicleDoc | null>(null);
  const [loadingExisting, setLoadingExisting] = useState(!!id);

  const [name, setName] = useState('');
  const [weightWithout, setWeightWithout] = useState('');
  const [weightWith, setWeightWith] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Edit mode: load the car and fill in the form
  useEffect(() => {
    if (!id) return;
    getVehicle(id)
      .then((doc) => {
        setExisting(doc);
        setName(doc.vehicle.name);
        // shown in the chosen units (stored in kg)
        const show = (kg: number) => String(Math.round(kgToDisplay(kg, units)));
        setWeightWithout(show(doc.vehicle.weightWithoutDriver));
        setWeightWith(show(doc.vehicle.weightWithDriver));
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load vehicle'))
      .finally(() => setLoadingExisting(false));
  }, [id]);

  const handleSave = async () => {
    const user = getUser();
    const without = parseFloat(weightWithout.replace(',', '.'));
    const withDriver = parseFloat(weightWith.replace(',', '.'));

    // Same rules the API checks, so the user gets the message before sending
    if (!user) return setError('You are signed out. Please log in again.');
    if (!name.trim()) return setError('Enter a vehicle name.');
    if (!(without > 0) || !(withDriver > 0)) return setError('Weights must be positive numbers.');
    if (withDriver < without) return setError('Weight with driver can’t be less than without driver.');

    setError('');
    setSaving(true);
    try {
      const info = {
        userId: user.id,
        name: name.trim(),
        // the API stores kg
        weightWithoutDriver: Math.round(displayToKg(without, units) * 10) / 10,
        weightWithDriver: Math.round(displayToKg(withDriver, units) * 10) / 10,
        photoUrl: existing?.vehicle.photoUrl ?? null,
      };
      if (existing) {
        await updateVehicle(existing._id, info);
        router.back(); // back to the vehicle's detail screen, which reloads
      } else {
        const doc = await createVehicle(info);
        router.replace({ pathname: '/vehicle/[id]', params: { id: doc._id } }); // open the new car
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save vehicle');
    } finally {
      setSaving(false);
    }
  };

  // Edit mode only: confirm, delete the car (and its sessions), then go back to the tabs
  const handleDelete = () => {
    if (!existing) return;
    Alert.alert('Delete vehicle?', `“${existing.vehicle.name}” and all of its sessions will be permanently deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setError('');
          setSaving(true);
          try {
            await deleteVehicle(existing._id);
            router.dismissAll(); // closes Edit + Vehicle detail; Home/Garage reload on focus
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not delete vehicle');
            setSaving(false);
          }
        },
      },
    ]);
  };

  if (loadingExisting) {
    return (
      <AppScreen>
        <ActivityIndicator color={colors.accent} />
      </AppScreen>
    );
  }

  return (
    <AppScreen gap={16}>
      <Pressable onPress={() => router.back()} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
        <Text style={styles.crumb}>← Home / Garage</Text>
      </Pressable>

      <Text style={styles.heading}>{existing ? 'Edit vehicle' : 'Add vehicle'}</Text>

      <View style={styles.formCard}>
        {!!error && <Text style={styles.error}>{error}</Text>}

        <TextField label="Vehicle name *" placeholder="e.g. Daily GTI" value={name} onChangeText={setName} />

        {/* TODO: expo-image-picker */}
        <Pressable style={styles.photo}>
          <View style={styles.photoIcon}>
            <ImagePlus size={22} color={colors.accent} strokeWidth={1.7} />
          </View>
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={styles.photoTitle}>Add a photo · Optional</Text>
            <Text style={styles.photoText}>JPG or PNG, up to 10 MB</Text>
          </View>
        </Pressable>

        <TextField
          label="Vehicle weight without driver *"
          unit={weightUnit(units)}
          placeholder={units === 'imperial' ? '3030' : '1375'}
          keyboardType="numeric"
          value={weightWithout}
          onChangeText={setWeightWithout}
        />
        <TextField
          label="Vehicle weight with driver *"
          unit={weightUnit(units)}
          placeholder={units === 'imperial' ? '3200' : '1450'}
          keyboardType="numeric"
          value={weightWith}
          onChangeText={setWeightWith}
        />
      </View>

      <View style={{ gap: 12 }}>
        <Button
          label={saving ? 'Saving…' : 'Save vehicle'}
          icon={<Check size={18} color={colors.white} strokeWidth={1.7} />}
          onPress={handleSave}
          disabled={saving}
        />
        <Button label="Cancel" variant="secondary" onPress={() => router.back()} />
        {existing && (
          <Button
            label="Delete vehicle"
            variant="secondary"
            icon={<Trash2 size={18} color={colors.white} strokeWidth={1.7} />}
            onPress={handleDelete}
            disabled={saving}
            style={styles.delete}
          />
        )}
        <Text style={styles.note}>Save to your garage. You can edit specs later.</Text>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  crumb: { fontFamily: fonts.medium, fontSize: 13, color: colors.accent },
  error: { fontFamily: fonts.medium, fontSize: 14, color: '#FF8A80' },
  delete: { backgroundColor: 'rgba(209,52,47,0.25)', borderColor: '#D1342F' },
  heading: { fontFamily: fonts.semibold, fontSize: 30, lineHeight: 36, color: colors.white },
  formCard: {
    gap: 16,
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.app.border,
    backgroundColor: colors.app.surface,
  },
  photo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.app.border,
  },
  photoIcon: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.app.avatar, alignItems: 'center', justifyContent: 'center' },
  photoTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.white },
  photoText: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 16, color: colors.app.textMuted },
  note: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: colors.app.textMuted },
});
