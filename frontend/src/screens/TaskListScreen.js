import { useState } from 'react';
import { View, Text, TextInput, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTasks } from '../context/TasksContext';
import { useUser } from '../context/UserContext';
import TaskCard from '../components/TaskCard';
import StatsRow from '../components/StatsRow';

const FILTERS = [['toutes', 'Toutes'], ['a_faire', 'À faire'], ['terminee', 'Terminées']];

export default function TaskListScreen({ navigation }) {
  const { tasks, stats, loading, refresh, pendingCount } = useTasks();
  const { currentUser } = useUser();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('toutes');
  const [refreshing, setRefreshing] = useState(false);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E88E5" />
        <Text style={{ marginTop: 12, color: '#555' }}>Chargement de vos tâches...</Text>
      </View>
    );
  }

  const data = tasks.filter((t) =>
    (filter === 'toutes' || t.status === filter) &&
    t.title.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.h1}>Mes tâches</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Profil')}>
            <Text style={[styles.sessionSub, { color: currentUser.color }]}>
              Session : {currentUser.name}
            </Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.plus} onPress={() => navigation.navigate('Ajouter')}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {pendingCount > 0 && (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline-outline" size={18} color="#B45309" />
          <Text style={styles.offlineText}>
            Mode hors-ligne : {pendingCount} action(s) en attente de synchronisation
          </Text>
        </View>
      )}

      <StatsRow stats={stats} />
      <View style={styles.search}>
        <Ionicons name="search" size={16} color="#888" />
        <TextInput style={{ flex: 1, marginLeft: 8 }} placeholder="Rechercher une tâche..." value={search} onChangeText={setSearch} />
      </View>
      <View style={styles.filters}>
        {FILTERS.map(([v, l]) => (
          <TouchableOpacity key={v} onPress={() => setFilter(v)} style={[styles.chip, filter === v && styles.chipActive]}>
            <Text style={{ color: filter === v ? '#fff' : '#333', fontWeight: '600' }}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <FlatList
        data={data}
        keyExtractor={(t) => String(t.id)}
        renderItem={({ item }) => <TaskCard task={item} onPress={(t) => navigation.navigate('Détails', { id: t.id })} />}
        ListEmptyComponent={<Text style={styles.empty}>Aucune tâche</Text>}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }} />}
        contentContainerStyle={{ paddingBottom: 20 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 16, paddingTop: 50 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  h1: { fontSize: 22, fontWeight: '700' },
  sessionSub: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  plus: { backgroundColor: '#1E88E5', borderRadius: 8, padding: 6 },
  search: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F2F4F7', borderRadius: 10, padding: 10, marginTop: 14 },
  filters: { flexDirection: 'row', gap: 8, marginVertical: 12 },
  chip: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 20, backgroundColor: '#F2F4F7' },
  chipActive: { backgroundColor: '#1E88E5' },
  empty: { textAlign: 'center', color: '#999', marginTop: 30 },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
    gap: 8,
  },
  offlineText: { color: '#92400E', fontSize: 13, fontWeight: '600', flex: 1 },
});
