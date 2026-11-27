import { View, Text, StyleSheet } from 'react-native';

export default function StatsRow({ stats }) {
  const items = [
    ['Total', stats.total, '#1E88E5', '#E3F2FD'],
    ['Terminées', stats.done, '#43A047', '#E8F5E9'],
    ['À faire', stats.todo, '#FB8C00', '#FFF3E0'],
  ];
  return (
    <View style={styles.row}>
      {items.map(([label, value, color, bg]) => (
        <View key={label} style={[styles.box, { backgroundColor: bg }]}>
          <Text style={{ color, fontWeight: '600' }}>{label}</Text>
          <Text style={{ color, fontSize: 26, fontWeight: '700' }}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  box: { flex: 1, alignItems: 'center', padding: 12, borderRadius: 10 },
});
