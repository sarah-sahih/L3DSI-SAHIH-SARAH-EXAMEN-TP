import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, ScrollView, Text, TextInput, TouchableOpacity, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import TaskMap from '../components/TaskMap';
import { api } from '../api/client';
import { useTasks } from '../context/TasksContext';
import { useUser } from '../context/UserContext';
import { PRIORITY, STATUS } from '../theme';
import { notify } from '../utils/dialog';

Notifications.setNotificationHandler({ handleNotification: async () => ({
  shouldShowAlert: true,
  shouldPlaySound: true,
  shouldSetBadge: false,
}) });

function Chips({ options, value, onChange }) {
  return (
    <View style={styles.row}>
      {Object.entries(options).map(([key, option]) => (
        <TouchableOpacity key={key} onPress={() => onChange(key)}
          style={[styles.chip, { backgroundColor: option.bg }, value === key && { borderColor: option.color, borderWidth: 2 }]}>
          <Text style={{ color: option.color, fontWeight: '600' }}>{option.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function formatFileSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function toLocalInputValue(date) {
  if (!date) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function TaskFormScreen({ navigation, route }) {
  const task = route.params?.task;
  const { addTask, updateTask } = useTasks();
  const { users, currentUser } = useUser();
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [priority, setPriority] = useState(task?.priority ?? 'moyenne');
  const [status, setStatus] = useState(task?.status ?? 'a_faire');
  const [sharedWith, setSharedWith] = useState(task?.shared_with ?? []);
  const [photoUri, setPhotoUri] = useState(task?.photo_uri ?? null);
  const [attachments, setAttachments] = useState(task?.attachments ?? []);
  const [reminderAt, setReminderAt] = useState(task?.reminder_at ? new Date(task.reminder_at) : null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [location, setLocation] = useState(task?.location_lat && task?.location_lng ? {
    latitude: task.location_lat,
    longitude: task.location_lng,
  } : null);
  const [locationAddress, setLocationAddress] = useState(task?.location_address ?? '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'android') {
      try {
        Notifications.setNotificationChannelAsync('task-reminders', {
          name: 'Rappels de tâches',
          importance: Notifications.AndroidImportance?.DEFAULT ?? 3,
          vibrationPattern: [0, 250, 250, 250],
        }).catch(() => {
          // Fallback silencieux si Expo Go n'initialise pas le canal sur cet Android
        });
      } catch {}
    }
  }, []);

  const pickPhoto = async (fromCamera) => {
    try {
      const permission = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        return notify(
          'Permission requise',
          fromCamera ? 'Autorise la caméra pour prendre une photo.' : 'Autorise la galerie pour choisir une photo.',
        );
      }
      const options = { mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8, base64: true };
      const result = fromCamera
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        try {
          setUploading(true);
          const uploaded = await api.uploadFile(
            asset.uri,
            asset.fileName || `photo_${Date.now()}.jpg`,
            asset.mimeType || 'image/jpeg',
            asset.base64 || null,
          );
          setPhotoUri(uploaded.url);
        } catch (uploadErr) {
          setPhotoUri(asset.uri); // fallback hors-ligne
          notify('Erreur upload photo', uploadErr.message || String(uploadErr));
        } finally {
          setUploading(false);
        }
      }
    } catch (e) {
      notify('Erreur photo', e.message || 'Impossible de récupérer la photo');
    }
  };

  const chooseFiles = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
      if (!result.canceled && result.assets) {
        setUploading(true);
        const uploaded = await Promise.all(
          result.assets.map(async (file) => {
            try {
              // Upload sur le serveur → URL accessible depuis tous les appareils
              const up = await api.uploadFile(file.uri, file.name, file.mimeType);
              return { name: up.name, uri: up.url, mimeType: up.mimeType, size: up.size };
            } catch (uploadErr) {
              notify('Erreur upload fichier', `${file.name}: ${uploadErr.message || String(uploadErr)}`);
              return { name: file.name, uri: file.uri, mimeType: file.mimeType, size: file.size };
            }
          })
        );
        setUploading(false);
        setAttachments((current) => [...current, ...uploaded]);
      }
    } catch (e) {
      setUploading(false);
      notify('Erreur documents', e.message || 'Impossible de sélectionner des fichiers');
    }
  };

  // Résout une adresse lisible depuis des coordonnées (natif puis fallback Nominatim sur Web)
  const resolveAddress = async (point) => {
    const addresses = await Location.reverseGeocodeAsync(point).catch(() => []);
    if (addresses && addresses[0]) {
      const formatted = [addresses[0].name, addresses[0].street, addresses[0].city].filter(Boolean).join(', ');
      if (formatted) return setLocationAddress(formatted);
    }
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${point.latitude}&lon=${point.longitude}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.display_name) return setLocationAddress(data.display_name);
      }
    } catch {}
    setLocationAddress(`${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`);
  };

  const chooseLocation = async () => {
    try {
      const isLocationEnabled = await Location.hasServicesEnabledAsync();
      if (!isLocationEnabled) {
        return notify(
          'Localisation désactivée',
          'Veuillez activer le service de localisation (GPS) dans les paramètres rapides de votre téléphone.'
        );
      }

      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        return notify('Permission requise', 'Autorisez l’accès à la position pour localiser la tâche.');
      }

      let current = null;
      try {
        current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
      } catch (err) {
        current = await Location.getLastKnownPositionAsync();
      }

      if (!current || !current.coords) {
        return notify(
          'Position introuvable',
          'Impossible d’obtenir le signal GPS actuel. Vérifiez que votre GPS est bien activé.'
        );
      }

      const point = { latitude: current.coords.latitude, longitude: current.coords.longitude };
      setLocation(point);
      await resolveAddress(point);
    } catch (e) {
      notify('Localisation', e.message || 'Impossible d’accéder à la position actuelle.');
    }
  };

  const selectMapLocation = async (event) => {
    const point = event?.nativeEvent?.coordinate;
    if (!point) return;
    setLocation(point);
    await resolveAddress(point);
  };

  const pickReminder = () => {
    if (Platform.OS === 'android') {
      try {
        DateTimePickerAndroid.open({
          value: reminderAt || new Date(),
          mode: 'date',
          is24Hour: true,
          onChange: (event, selectedDate) => {
            if (event.type === 'dismissed' || !selectedDate) return;
            const chosenDate = selectedDate;
            DateTimePickerAndroid.open({
              value: chosenDate,
              mode: 'time',
              is24Hour: true,
              onChange: (timeEvent, selectedTime) => {
                if (timeEvent.type === 'dismissed' || !selectedTime) return;
                const finalDate = new Date(chosenDate);
                finalDate.setHours(selectedTime.getHours());
                finalDate.setMinutes(selectedTime.getMinutes());
                setReminderAt(finalDate);
              },
            });
          },
        });
      } catch (e) {
        console.warn('Erreur DateTimePickerAndroid', e);
      }
    } else if (Platform.OS === 'ios') {
      setShowDatePicker(true);
    } else {
      const now = new Date(Date.now() + 3600000);
      const defaultVal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const input = window.prompt('Entrez la date et l’heure du rappel (AAAA-MM-JJ HH:MM) :', defaultVal);
      if (input) {
        const parsed = new Date(input.replace(' ', 'T'));
        if (!isNaN(parsed.getTime())) setReminderAt(parsed);
      }
    }
  };

  const save = async () => {
    if (!title.trim()) return notify('Erreur', 'Le titre est obligatoire');
    setSaving(true);
    try {
      const data = {
        title: title.trim(), description, priority, status,
        photo_uri: photoUri, attachments,
        reminder_at: reminderAt?.toISOString() ?? null,
        location_lat: location?.latitude ?? null,
        location_lng: location?.longitude ?? null,
        location_address: locationAddress || null,
        shared_with: sharedWith,
      };
      if (task) {
        await updateTask(task.id, data);
        navigation.goBack();
      } else {
        await addTask(data);
        navigation.navigate('Tâches');
      }
    } catch (e) {
      notify('Erreur', e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.label}>Titre *</Text>
      <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Ex: Préparer la présentation" />
      <Text style={styles.label}>Description</Text>
      <TextInput style={[styles.input, { height: 100, textAlignVertical: 'top' }]} multiline
        value={description} onChangeText={setDescription} placeholder="Détails de la tâche..." />
      <Text style={styles.label}>Priorité</Text>
      <Chips options={PRIORITY} value={priority} onChange={setPriority} />
      {task && <><Text style={styles.label}>Statut</Text><Chips options={STATUS} value={status} onChange={setStatus} /></>}

      {/* Section Photo */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Ionicons name="camera-outline" size={18} color="#1E88E5" />
          <Text style={styles.sectionTitle}>Photo</Text>
        </View>
        {photoUri && (
          <View style={styles.photoRow}>
            <Image source={{ uri: photoUri }} style={styles.preview} />
            <TouchableOpacity style={styles.removeBtn} onPress={() => setPhotoUri(null)}>
              <Text style={styles.removeBtnText}>✕ Supprimer</Text>
            </TouchableOpacity>
          </View>
        )}
        <View style={styles.row}>
          <TouchableOpacity style={[styles.secondaryButton, styles.flexBtn]} onPress={() => pickPhoto(true)}>
            <Ionicons name="camera" size={16} color="#1E88E5" />
            <Text style={styles.secondaryBtnText}>Caméra</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.secondaryButton, styles.flexBtn]} onPress={() => pickPhoto(false)}>
            <Ionicons name="images" size={16} color="#1E88E5" />
            <Text style={styles.secondaryBtnText}>Galerie</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Section Fichiers */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Ionicons name="attach-outline" size={18} color="#1E88E5" />
          <Text style={styles.sectionTitle}>Fichiers ({attachments.length})</Text>
        </View>
        {uploading && (
          <View style={styles.uploadingRow}>
            <ActivityIndicator size="small" color="#1E88E5" />
            <Text style={styles.uploadingText}>Envoi sur le serveur...</Text>
          </View>
        )}
        {attachments.map((file, index) => (
          <View key={`${file.uri}-${file.name}-${index}`} style={styles.fileRow}>
            <TouchableOpacity
              style={styles.fileInfo}
              onPress={() => {
                if (file.uri?.startsWith('http')) {
                  Linking.openURL(file.uri).catch(() => {});
                }
              }}
            >
              <Ionicons
                name={file.mimeType?.startsWith('image/') ? 'image-outline' : 'document-outline'}
                size={18}
                color="#1E88E5"
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.file} numberOfLines={1}>{file.name}</Text>
                {file.size ? <Text style={styles.fileSize}>{formatFileSize(file.size)}</Text> : null}
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.removeFileBtn}
              onPress={() => setAttachments((current) => current.filter((_, i) => i !== index))}
            >
              <Text style={styles.removeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>
        ))}
        <TouchableOpacity style={styles.secondaryButton} onPress={chooseFiles}>
          <Ionicons name="folder-open-outline" size={16} color="#1E88E5" />
          <Text style={styles.secondaryBtnText}>Ajouter des fichiers</Text>
        </TouchableOpacity>
      </View>

      {/* Section Rappel */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Ionicons name="alarm-outline" size={18} color="#1E88E5" />
          <Text style={styles.sectionTitle}>Rappel</Text>
          {reminderAt && (
            <TouchableOpacity style={styles.clearInlineBtn} onPress={() => setReminderAt(null)}>
              <Text style={styles.removeBtnText}>✕ Effacer</Text>
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.quickRow}>
          <TouchableOpacity
            style={styles.quickChip}
            onPress={() => setReminderAt(new Date(Date.now() + 3600000))}
          >
            <Text style={styles.quickChipText}>Dans 1h</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickChip}
            onPress={() => {
              const d = new Date();
              d.setDate(d.getDate() + 1);
              d.setHours(9, 0, 0, 0);
              setReminderAt(d);
            }}
          >
            <Text style={styles.quickChipText}>Demain 9h</Text>
          </TouchableOpacity>
        </View>
        {Platform.OS === 'web' ? (
          <input
            type="datetime-local"
            value={toLocalInputValue(reminderAt)}
            onChange={(e) => {
              const val = e.target.value;
              if (!val) return setReminderAt(null);
              const parsed = new Date(val);
              if (!isNaN(parsed.getTime())) setReminderAt(parsed);
            }}
            style={webDateInputStyle}
          />
        ) : (
          <TouchableOpacity style={styles.secondaryButton} onPress={pickReminder}>
            <Ionicons name="calendar-outline" size={16} color="#1E88E5" />
            <Text style={styles.secondaryBtnText}>
              {reminderAt ? reminderAt.toLocaleString() : 'Choisir une date et une heure'}
            </Text>
          </TouchableOpacity>
        )}
        {Platform.OS === 'ios' && showDatePicker && (
          <DateTimePicker
            value={reminderAt || new Date()}
            mode="datetime"
            onChange={(_, date) => {
              setShowDatePicker(false);
              if (date) setReminderAt(date);
            }}
          />
        )}
      </View>

      {/* Section Localisation */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Ionicons name="location-outline" size={18} color="#1E88E5" />
          <Text style={styles.sectionTitle}>Localisation</Text>
          {location && (
            <TouchableOpacity
              style={styles.clearInlineBtn}
              onPress={() => { setLocation(null); setLocationAddress(''); }}
            >
              <Text style={styles.removeBtnText}>✕ Effacer</Text>
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity style={styles.secondaryButton} onPress={chooseLocation}>
          <Ionicons name="navigate-outline" size={16} color="#1E88E5" />
          <Text style={styles.secondaryBtnText}>Utiliser ma position actuelle</Text>
        </TouchableOpacity>
        <Text style={styles.hint}>Appuyez sur la carte pour placer ou déplacer le repère</Text>
        <TaskMap
          location={location}
          style={styles.map}
          onPress={selectMapLocation}
          interactive
        />
        {location && (
          <TextInput
            style={[styles.input, { marginTop: 10 }]}
            value={locationAddress}
            onChangeText={setLocationAddress}
            placeholder="Adresse ou nom du lieu..."
          />
        )}
      </View>

      {/* Section Observateurs / Partage */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Ionicons name="people-outline" size={18} color="#1E88E5" />
          <Text style={styles.sectionTitle}>Observateurs</Text>
        </View>
        <Text style={styles.hint}>Choisissez qui peut observer cette tâche avec {currentUser.name} :</Text>
        <View style={styles.row}>
          {users
            .filter((u) => u.id !== currentUser.id)
            .map((user) => {
              const selected = sharedWith.includes(user.id);
              return (
                <TouchableOpacity
                  key={user.id}
                  onPress={() =>
                    setSharedWith((cur) =>
                      selected ? cur.filter((id) => id !== user.id) : [...cur, user.id],
                    )
                  }
                  style={[
                    styles.observerChip,
                    selected && { borderColor: user.color, backgroundColor: '#EFF6FF' },
                  ]}
                >
                  <Ionicons
                    name={selected ? 'checkbox' : 'square-outline'}
                    size={16}
                    color={selected ? user.color : '#64748B'}
                  />
                  <Text style={[styles.observerName, selected && { color: user.color }]}>
                    {user.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
        </View>
      </View>

      <TouchableOpacity style={[styles.button, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
        <Text style={styles.buttonText}>Enregistrer</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const webDateInputStyle = {
  padding: 10,
  borderRadius: 8,
  border: '1px solid #cbd5e1',
  fontSize: 14,
  width: '100%',
  boxSizing: 'border-box',
  backgroundColor: '#fff',
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#fff' },
  label: { marginTop: 14, marginBottom: 6, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, backgroundColor: '#fff' },
  row: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: 'transparent', alignItems: 'center' },
  sectionCard: { marginTop: 16, padding: 12, borderRadius: 10, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  sectionTitle: { fontWeight: '700', fontSize: 15, color: '#1e293b', flex: 1 },
  clearInlineBtn: { backgroundColor: '#ffebee', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  secondaryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 11, borderRadius: 8, backgroundColor: '#eef5ff', marginBottom: 6 },
  flexBtn: { flex: 1 },
  secondaryBtnText: { color: '#1e40af', fontWeight: '600' },
  uploadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  uploadingText: { color: '#1E88E5', fontSize: 13 },
  preview: { width: 110, height: 110, borderRadius: 8 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  fileRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, marginBottom: 6 },
  fileInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, marginRight: 8 },
  file: { color: '#1e293b', fontWeight: '500' },
  fileSize: { color: '#64748b', fontSize: 11 },
  removeBtn: { backgroundColor: '#ffebee', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  removeFileBtn: { backgroundColor: '#ffebee', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  removeBtnText: { color: '#e53935', fontWeight: '700' },
  quickRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  quickChip: { backgroundColor: '#e0f2fe', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  quickChipText: { color: '#0369a1', fontWeight: '600', fontSize: 12 },
  map: { height: 220, marginTop: 6, borderRadius: 8 },
  hint: { color: '#64748b', fontSize: 12, marginBottom: 4 },
  observerChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#fff', marginTop: 4 },
  observerName: { fontWeight: '600', color: '#334155' },
  button: { marginTop: 24, marginBottom: 30, backgroundColor: '#1E88E5', padding: 14, borderRadius: 8, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700' },
});
