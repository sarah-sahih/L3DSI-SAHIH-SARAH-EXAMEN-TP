import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useUser } from '../context/UserContext';
import { PRIORITY, STATUS } from '../theme';

export default function TaskCard({ task, onPress }) {
  const { users, currentUser } = useUser();
  const p = PRIORITY[task.priority];
  const s = STATUS[task.status];
  const isObserver = Boolean(task.user_id && task.user_id !== currentUser.id);
  const ownerName = users.find((u) => u.id === task.user_id)?.name;
  const sharedCount = task.shared_with?.length ?? 0;

  return (
    <TouchableOpacity style={[styles.card, { borderLeftColor: p.color }]} onPress={() => onPress(task)}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{task.title}</Text>
        <View style={styles.row}>
          <Text style={[styles.badge, { color: p.color, backgroundColor: p.bg }]}>{p.label}</Text>
          <Text style={[styles.badge, { color: s.color, backgroundColor: s.bg }]}>{s.label}</Text>
        </View>
        {(isObserver || sharedCount > 0) && (
          <Text style={styles.sharedInfo}>
            {isObserver
              ? `👁️ Partagée par ${ownerName || 'un autre utilisateur'}`
              : `👥 Partagée avec ${sharedCount} observateur(s)`}
          </Text>
        )}
      </View>
      <Ionicons name="chevron-forward" size={18} color="#999" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 14,
    borderRadius: 10, marginBottom: 10, borderLeftWidth: 5, elevation: 2,
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  title: { fontSize: 16, fontWeight: '600', marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  badge: { fontSize: 12, fontWeight: '600', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, overflow: 'hidden' },
  sharedInfo: { marginTop: 6, fontSize: 11, color: '#475569', fontWeight: '600' },
});
