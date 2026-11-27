import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { useTasks } from '../context/TasksContext';
import { notify } from './dialog';

const CHANNEL_ID = 'task-reminders';
const LOCATION_RADIUS_METERS = 200;
const LOCATION_RESET_METERS = 350;

// Calcule la distance en mètres entre deux coordonnées GPS (Haversine)
function distanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function ensureNotificationPermission() {
  if (Platform.OS === 'web') {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => {});
    }
    return typeof Notification !== 'undefined' && Notification.permission === 'granted';
  }
  if (Platform.OS === 'android') {
    try {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Rappels de tâches',
        importance: Notifications.AndroidImportance?.HIGH ?? 4,
        vibrationPattern: [0, 250, 250, 250],
      });
    } catch {}
  }
  const perm = await Notifications.getPermissionsAsync().catch(() => null);
  if (perm?.granted) return true;
  const req = await Notifications.requestPermissionsAsync().catch(() => null);
  return Boolean(req?.granted);
}

async function triggerImmediateNotification(title, body) {
  if (Platform.OS === 'web') {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
        return;
      } catch {}
    }
    notify(title, body);
    return;
  }

  try {
    const granted = await ensureNotificationPermission();
    if (!granted) return;
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: null,
    });
  } catch (e) {
    console.warn('Notification immédiate impossible', e);
  }
}

export function ReminderManager() {
  const { tasks } = useTasks();
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;

  const notifiedDateKeys = useRef(new Set());
  const notifiedLocationIds = useRef(new Set());

  // 1. Synchronise les rappels Date & Heure sur mobile dès que la liste des tâches change
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const scheduledTasks = tasks.filter(
      (t) => t.status !== 'terminee' && t.reminder_at && new Date(t.reminder_at) > new Date(),
    );

    let cancelled = false;
    (async () => {
      try {
        await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
        if (cancelled || scheduledTasks.length === 0) return;

        const granted = await ensureNotificationPermission();
        if (!granted || cancelled) return;

        const dateType = Notifications.SchedulableTriggerInputTypes?.DATE ?? 'date';
        for (const t of scheduledTasks) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: '⏰ Rappel de tâche',
              body: t.title,
            },
            trigger: {
              type: dateType,
              date: new Date(t.reminder_at),
              channelId: CHANNEL_ID,
            },
          });
        }
      } catch (e) {
        console.warn('Planification des rappels ignorée', e);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [tasks]);

  // 2. Sur Web, vérifie toutes les 10s les rappels Date & Heure arrivés à échéance
  useEffect(() => {
    if (Platform.OS !== 'web') return;

    const hasReminders = tasks.some((t) => t.status !== 'terminee' && t.reminder_at);
    if (hasReminders) {
      ensureNotificationPermission().catch(() => {});
    }

    const checkWebReminders = () => {
      const now = Date.now();
      for (const t of tasksRef.current) {
        if (t.status === 'terminee' || !t.reminder_at) continue;
        const targetMs = new Date(t.reminder_at).getTime();
        if (isNaN(targetMs)) continue;

        const key = `${t.id}:${t.reminder_at}`;
        // Déclenche si l'heure est passée depuis moins de 5 minutes et pas encore notifiée
        if (now >= targetMs && now - targetMs < 5 * 60 * 1000 && !notifiedDateKeys.current.has(key)) {
          notifiedDateKeys.current.add(key);
          triggerImmediateNotification('⏰ Rappel de tâche', t.title);
        }
      }
    };

    checkWebReminders();
    const interval = setInterval(checkWebReminders, 10000);
    return () => clearInterval(interval);
  }, [tasks]);

  // 3. Surveille la localisation (Mobile + Web) s'il existe au moins une tâche géolocalisée active
  const hasLocationTasks = tasks.some(
    (t) => t.status !== 'terminee' && t.location_lat != null && t.location_lng != null,
  );

  useEffect(() => {
    if (!hasLocationTasks) return;

    const checkPosition = (lat, lng) => {
      for (const t of tasksRef.current) {
        if (t.status === 'terminee' || t.location_lat == null || t.location_lng == null) continue;
        const dist = distanceMeters(lat, lng, Number(t.location_lat), Number(t.location_lng));

        if (dist <= LOCATION_RADIUS_METERS && !notifiedLocationIds.current.has(t.id)) {
          notifiedLocationIds.current.add(t.id);
          const place = t.location_address ? ` (${t.location_address})` : '';
          triggerImmediateNotification('📍 Rappel à proximité', `${t.title}${place}`);
        } else if (dist > LOCATION_RESET_METERS && notifiedLocationIds.current.has(t.id)) {
          // Réinitialise si l'utilisateur s'éloigne pour pouvoir re-notifier s'il revient plus tard
          notifiedLocationIds.current.delete(t.id);
        }
      }
    };

    if (Platform.OS === 'web') {
      if (typeof navigator === 'undefined' || !navigator.geolocation) return;
      const watchId = navigator.geolocation.watchPosition(
        (pos) => checkPosition(pos.coords.latitude, pos.coords.longitude),
        () => {},
        { enableHighAccuracy: false, maximumAge: 15000, timeout: 15000 },
      );
      return () => navigator.geolocation.clearWatch(watchId);
    }

    let subscription = null;
    let cancelled = false;
    (async () => {
      try {
        const enabled = await Location.hasServicesEnabledAsync();
        if (!enabled || cancelled) return;

        let perm = await Location.getForegroundPermissionsAsync();
        if (!perm.granted) {
          perm = await Location.requestForegroundPermissionsAsync();
        }
        if (!perm.granted || cancelled) return;

        subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            distanceInterval: 50,
            timeInterval: 15000,
          },
          (loc) => checkPosition(loc.coords.latitude, loc.coords.longitude),
        );
      } catch (e) {
        console.warn('Surveillance localisation ignorée', e);
      }
    })();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [hasLocationTasks]);

  return null;
}
