import { useState } from 'react';
import { Alert, Image, Linking, Platform, ScrollView, TextInput, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import TaskMap from '../components/TaskMap';
import { useTasks } from '../context/TasksContext';
import { useUser } from '../context/UserContext';
import { PRIORITY, STATUS, formatDate } from '../theme';
import { confirmDialog, notify } from '../utils/dialog';

export default function TaskDetailScreen({ navigation, route }) {
  const { tasks, deleteTask, addComment } = useTasks();
  const { users, currentUser } = useUser();
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const task = tasks.find((item) => item.id === route.params.id);
  if (!task) return null;

  const submitComment = async () => {
    const trimmed = commentText.trim();
    if (!trimmed) return;
    setSendingComment(true);
    try {
      await addComment(task.id, trimmed);
      setCommentText('');
    } catch (e) {
      notify('Erreur', e.message || "Impossible d'envoyer le commentaire");
    } finally {
      setSendingComment(false);
    }
  };
  const isOwner = !task.user_id || task.user_id === currentUser.id;
  const ownerName = users.find((u) => u.id === task.user_id)?.name;
  const observerNames = (task.shared_with || [])
    .map((id) => users.find((u) => u.id === id)?.name)
    .filter(Boolean);
  const priority = PRIORITY[task.priority];
  const status = STATUS[task.status];
  const confirmDelete = () => confirmDialog('Supprimer', 'Voulez-vous vraiment supprimer cette tâche ?', async () => {
    try { await deleteTask(task.id); navigation.goBack(); } catch (e) { notify('Erreur', e.message); }
  });

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={[styles.card, { borderLeftColor: priority.color }]}>
        <Text style={styles.title}>{task.title}</Text>
        <View style={styles.row}>
          <Text style={[styles.badge, { color: priority.color, backgroundColor: priority.bg }]}>{priority.label}</Text>
          <Text style={[styles.badge, { color: status.color, backgroundColor: status.bg }]}>{status.label}</Text>
        </View>
      </View>
      <Text style={styles.desc}>{task.description || 'Aucune description'}</Text>
      {task.photo_uri && <Image source={{ uri: task.photo_uri }} style={styles.photo} />}
      {task.attachments?.map((file) => (
        <TouchableOpacity
          key={`${file.uri}-${file.name}`}
          onPress={() => {
            const isServerUrl = file.uri && (file.uri.startsWith('http://') || file.uri.startsWith('https://'));
            if (!isServerUrl && Platform.OS === 'android') {
              // URI locale file:// : ne peut pas être ouverte cross-app sur Android
              Alert.alert(
                'Pièce jointe',
                `Fichier : ${file.name}\n\nCe fichier a été ajouté hors-ligne et n'a pas pu être envoyé au serveur. Il n'est accessible que depuis cet appareil.`,
              );
            } else {
              Linking.openURL(file.uri).catch(() =>
                Alert.alert('Erreur', "Impossible d'ouvrir ce fichier."),
              );
            }
          }}
        >
          <Text style={styles.file}>📎 {file.name}</Text>
        </TouchableOpacity>
      ))}
      {task.reminder_at && <View style={styles.info}><Ionicons name="alarm-outline" size={18} color="#666" /><Text style={styles.infoText}>Rappel : {new Date(task.reminder_at).toLocaleString()}</Text></View>}
      {task.location_lat && task.location_lng && (
        <TaskMap
          location={{ latitude: task.location_lat, longitude: task.location_lng }}
          style={styles.map}
        />
      )}
      {task.location_address && <Text style={styles.address}>📍 {task.location_address}</Text>}
      <View style={styles.info}><Ionicons name="calendar-outline" size={16} color="#666" /><Text style={styles.infoText}>Créée le : {formatDate(task.created_at)}</Text></View>
      {!isOwner && (
        <View style={styles.sharedBanner}>
          <Ionicons name="eye-outline" size={18} color="#1E40AF" />
          <Text style={styles.sharedBannerText}>
            Partagée par {ownerName || 'un autre utilisateur'} (mode observateur)
          </Text>
        </View>
      )}
      {isOwner && observerNames.length > 0 && (
        <View style={styles.info}>
          <Ionicons name="people-outline" size={16} color="#1E88E5" />
          <Text style={[styles.infoText, { color: '#1E88E5' }]}>
            Observateurs : {observerNames.join(', ')}
          </Text>
        </View>
      )}
      {isOwner && (
        <>
          <TouchableOpacity style={[styles.btn, { backgroundColor: '#1E88E5' }]} onPress={() => navigation.navigate('Formulaire', { task })}><Text style={styles.btnText}>Modifier</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.btn, { backgroundColor: '#E53935' }]} onPress={confirmDelete}><Text style={styles.btnText}>Supprimer</Text></TouchableOpacity>
        </>
      )}

      {/* Section Commentaires (observateurs + créateur) */}
      <View style={styles.commentsBox}>
        <Text style={styles.commentsTitle}>
          💬 Commentaires ({(task.comments || []).length})
        </Text>
        <View style={styles.commentInputRow}>
          <TextInput
            style={styles.commentInput}
            value={commentText}
            onChangeText={setCommentText}
            placeholder="Ajouter un commentaire..."
            multiline
          />
          <TouchableOpacity
            style={[styles.sendBtn, sendingComment && { opacity: 0.6 }]}
            onPress={submitComment}
            disabled={sendingComment}
          >
            <Ionicons name="send" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
        {(task.comments || []).map((c) => (
          <View key={c.id} style={styles.commentItem}>
            <View style={styles.commentHeader}>
              <Text style={styles.commentAuthor}>{c.author_name}</Text>
              <Text style={styles.commentDate}>{formatDate(c.created_at)}</Text>
            </View>
            <Text style={styles.commentBody}>{c.body}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16, paddingBottom: 32 },
  card: { borderLeftWidth: 5, backgroundColor: '#fff', padding: 14, borderRadius: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4 },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 10 },
  row: { flexDirection: 'row', gap: 8 },
  badge: { fontSize: 12, fontWeight: '600', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, overflow: 'hidden' },
  desc: { marginVertical: 16, color: '#444', lineHeight: 20 },
  photo: { width: '100%', height: 220, borderRadius: 8, marginBottom: 12 },
  file: { color: '#1E88E5', marginBottom: 8 },
  info: { flexDirection: 'row', alignItems: 'center', marginVertical: 8 },
  infoText: { marginLeft: 6, color: '#666' },
  map: { height: 200, borderRadius: 8, marginVertical: 8 },
  address: { color: '#555', marginVertical: 8 },
  btn: { padding: 14, borderRadius: 8, alignItems: 'center', marginBottom: 12 },
  btnText: { color: '#fff', fontWeight: '700' },
  sharedBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', borderWidth: 1, padding: 12, borderRadius: 8, marginTop: 8, marginBottom: 12 },
  sharedBannerText: { color: '#1E40AF', fontWeight: '600', flex: 1 },
  commentsBox: { marginTop: 12, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  commentsTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 10 },
  commentInputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 12 },
  commentInput: { flex: 1, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 10, maxHeight: 90, backgroundColor: '#F8FAFC' },
  sendBtn: { backgroundColor: '#1E88E5', padding: 12, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  commentItem: { backgroundColor: '#F8FAFC', borderRadius: 8, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  commentHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  commentAuthor: { fontWeight: '700', color: '#0F172A', fontSize: 13 },
  commentDate: { color: '#64748B', fontSize: 11 },
  commentBody: { color: '#334155', lineHeight: 19 },
});
