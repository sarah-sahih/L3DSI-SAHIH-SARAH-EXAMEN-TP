import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api, setApiUserId } from '../api/client';
import { useUser } from '../context/UserContext';
import { useTasks } from '../context/TasksContext';
import { formatDate } from '../theme';

export default function ProfileScreen() {
  const { users, currentUser, switchUser } = useUser();
  const { stats, pendingCount } = useTasks();
  const [notifications, setNotifications] = useState([]);

  const loadNotifications = useCallback(async () => {
    try {
      setApiUserId(currentUser.id);
      const list = await api.notifications();
      setNotifications(Array.isArray(list) ? list : []);
    } catch {
      setNotifications([]);
    }
  }, [currentUser.id]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications]),
  );

  const markAllRead = async () => {
    try {
      await api.markNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {}
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Carte Session en cours */}
      <View style={[styles.activeCard, { borderColor: currentUser.color }]}>
        <View style={styles.activeBadgeRow}>
          <View style={[styles.dot, { backgroundColor: currentUser.color }]} />
          <Text style={[styles.activeBadgeText, { color: currentUser.color }]}>
            Session en cours
          </Text>
        </View>
        <View style={styles.activeInfo}>
          <View style={[styles.avatarLg, { backgroundColor: currentUser.color }]}>
            <Text style={styles.avatarLgText}>{currentUser.name[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.activeName}>{currentUser.name}</Text>
            <Text style={styles.activeEmail}>{currentUser.email}</Text>
            <Text style={styles.activeStats}>
              {stats.total} tâche(s) • {stats.todo} à faire • {stats.done} terminée(s)
            </Text>
          </View>
        </View>
        {pendingCount > 0 && (
          <Text style={styles.pendingNote}>
            ⏳ {pendingCount} action(s) hors-ligne en attente pour {currentUser.name}
          </Text>
        )}
      </View>

      {/* Section Notifications */}
      <View style={styles.notifHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="notifications-outline" size={18} color="#1E293B" />
          <Text style={styles.sectionTitleNoMargin}>Notifications</Text>
          {unreadCount > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>{unreadCount}</Text>
            </View>
          )}
        </View>
        {unreadCount > 0 && (
          <TouchableOpacity onPress={markAllRead}>
            <Text style={styles.markReadText}>Tout marquer lu</Text>
          </TouchableOpacity>
        )}
      </View>

      {notifications.length === 0 ? (
        <Text style={styles.emptyNotif}>Aucune notification pour {currentUser.name}.</Text>
      ) : (
        <View style={{ marginBottom: 22 }}>
          {notifications.map((n) => (
            <View key={n.id} style={[styles.notifCard, !n.is_read && styles.notifUnread]}>
              <Ionicons
                name={n.is_read ? 'chatbubble-outline' : 'chatbubble-ellipses'}
                size={18}
                color={n.is_read ? '#64748B' : '#1E88E5'}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.notifMsg, !n.is_read && { fontWeight: '700' }]}>
                  {n.message}
                </Text>
                <Text style={styles.notifDate}>{formatDate(n.created_at)}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Liste des 3 utilisateurs pour switcher */}
      <Text style={styles.sectionTitle}>Changer d'utilisateur</Text>
      {users.map((user) => {
        const isActive = user.id === currentUser.id;
        return (
          <TouchableOpacity
            key={user.id}
            style={[styles.userCard, isActive && { borderColor: user.color, backgroundColor: '#F8FAFC' }]}
            onPress={() => {
              if (!isActive) switchUser(user);
            }}
            activeOpacity={0.75}
          >
            <View style={[styles.avatarSm, { backgroundColor: user.color }]}>
              <Text style={styles.avatarSmText}>{user.name[0]}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.userName}>{user.name}</Text>
              <Text style={styles.userEmail}>{user.email}</Text>
            </View>
            {isActive ? (
              <View style={[styles.pill, { backgroundColor: user.color }]}>
                <Ionicons name="checkmark-circle" size={14} color="#fff" />
                <Text style={styles.pillText}>Actif</Text>
              </View>
            ) : (
              <View style={styles.switchPill}>
                <Text style={styles.switchText}>Utiliser</Text>
                <Ionicons name="arrow-forward" size={14} color="#1E88E5" />
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 20, paddingTop: 48, paddingBottom: 32 },
  activeCard: {
    borderWidth: 2,
    borderRadius: 14,
    padding: 16,
    backgroundColor: '#F8FAFC',
    marginBottom: 22,
  },
  activeBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  activeBadgeText: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  activeInfo: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarLg: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  avatarLgText: { color: '#fff', fontSize: 24, fontWeight: '800' },
  activeName: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  activeEmail: { color: '#64748B', fontSize: 13, marginTop: 2 },
  activeStats: { color: '#334155', fontSize: 13, fontWeight: '600', marginTop: 6 },
  pendingNote: { marginTop: 10, color: '#B45309', fontSize: 12, fontWeight: '600' },
  notifHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitleNoMargin: { fontSize: 16, fontWeight: '700', color: '#1E293B' },
  unreadBadge: { backgroundColor: '#E53935', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1 },
  unreadBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  markReadText: { color: '#1E88E5', fontSize: 12, fontWeight: '700' },
  emptyNotif: { color: '#64748B', fontSize: 13, marginBottom: 22, fontStyle: 'italic' },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#fff',
    marginBottom: 8,
  },
  notifUnread: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  notifMsg: { color: '#0F172A', fontSize: 13, lineHeight: 18 },
  notifDate: { color: '#64748B', fontSize: 11, marginTop: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 12 },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#fff',
    marginBottom: 10,
  },
  avatarSm: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  avatarSmText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  userName: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  userEmail: { fontSize: 12, color: '#64748B' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14 },
  pillText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  switchPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: '#EFF6FF' },
  switchText: { color: '#1E88E5', fontSize: 12, fontWeight: '700' },
});
