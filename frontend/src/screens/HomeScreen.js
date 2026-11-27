import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTasks } from '../context/TasksContext';
import { useUser } from '../context/UserContext';
import StatsRow from '../components/StatsRow';

export default function HomeScreen({ navigation }) {
  const { stats, pendingCount } = useTasks();
  const { currentUser } = useUser();
  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.sessionBadge, { borderColor: currentUser.color }]}
        onPress={() => navigation.navigate('Profil')}
      >
        <Ionicons name="person-circle" size={18} color={currentUser.color} />
        <Text style={styles.sessionText}>Session : {currentUser.name}</Text>
      </TouchableOpacity>
      <Text style={styles.logo}>MyTasks</Text>
      <Text style={styles.sub}>Organisez vos tâches, atteignez vos objectifs !</Text>
      {pendingCount > 0 && (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline-outline" size={18} color="#B45309" />
          <Text style={styles.offlineText}>
            {pendingCount} action(s) enregistrée(s) hors-ligne en attente de synchronisation
          </Text>
        </View>
      )}
      <StatsRow stats={stats} />
      <TouchableOpacity style={[styles.btn, { backgroundColor: '#1E88E5' }]} onPress={() => navigation.navigate('Tâches')}>
        <Text style={styles.btnText}>Mes tâches</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, { backgroundColor: '#2E9E4F' }]} onPress={() => navigation.navigate('Ajouter')}>
        <Text style={styles.btnText}>Ajouter une tâche</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 20, justifyContent: 'center' },
  sessionBadge: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    backgroundColor: '#F8FAFC',
    marginBottom: 14,
  },
  sessionText: { fontSize: 13, fontWeight: '700', color: '#1E293B' },
  logo: { fontSize: 34, fontWeight: '800', textAlign: 'center', color: '#1a2b4a' },
  sub: { textAlign: 'center', color: '#666', marginVertical: 12, marginBottom: 28 },
  btn: { padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 16,
    gap: 8,
  },
  offlineText: { color: '#92400E', fontSize: 13, fontWeight: '600', flex: 1 },
});
