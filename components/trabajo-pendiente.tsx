import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { TRABAJO_PENDIENTE_MAX } from '@/lib/trabajo-pendiente';

type Props = {
  habilitado: boolean;
  detalle: string;
  editable: boolean;
  onToggle: (value: boolean) => void;
  onChange: (value: string) => void;
};

export default function TrabajoPendiente({ habilitado, detalle, editable, onToggle, onChange }: Props) {
  if (!habilitado) {
    if (!editable) return null;
    return <Pressable style={styles.add} accessibilityRole="button" accessibilityLabel="Agregar trabajo pendiente"
      onPress={() => onToggle(true)}>
      <Ionicons name="add-circle-outline" size={18} color="#b45309" />
      <Text style={styles.addText}>Agregar pendiente</Text>
    </Pressable>;
  }

  return <View style={styles.card}>
    <View style={styles.header}>
      <Ionicons name="alert-circle-outline" size={19} color="#b45309" />
      <Text style={styles.title}>Trabajo pendiente</Text>
      {editable ? <Pressable accessibilityRole="button" accessibilityLabel="Quitar trabajo pendiente"
        hitSlop={10} onPress={() => { onToggle(false); onChange(''); }}>
        <Text style={styles.remove}>Quitar</Text>
      </Pressable> : <Text style={styles.badge}>Con pendientes</Text>}
    </View>
    {editable ? <>
      <Text style={styles.hint}>Indica que falta realizar, cambiar o entregar.</Text>
      <TextInput accessibilityLabel="Detalle del trabajo pendiente" style={styles.input}
        editable={editable} value={detalle} onChangeText={onChange} multiline textAlignVertical="top"
        maxLength={TRABAJO_PENDIENTE_MAX} placeholder="Ej: Falta reemplazar el cable de conexion del switch." />
    </> : <Text style={styles.detail} selectable>{detalle}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  add: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 12,
    borderWidth: 1, borderColor: '#fed7aa', borderRadius: 10, backgroundColor: '#fff7ed', marginBottom: 12 },
  addText: { color: '#b45309', fontSize: 12, fontWeight: '700' },
  card: { backgroundColor: '#fff7ed', borderColor: '#fed7aa', borderWidth: 1, borderRadius: 14, padding: 14, gap: 10, marginBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  title: { fontSize: 14, fontWeight: '800', color: '#9a3412', flex: 1 },
  hint: { fontSize: 11, lineHeight: 16, color: '#92400e' },
  input: { backgroundColor: '#fff', borderColor: '#fdba74', borderWidth: 1, borderRadius: 10, padding: 12,
    fontSize: 14, color: '#0f172a', minHeight: 96 },
  remove: { color: '#9a3412', fontWeight: '700', fontSize: 12, paddingVertical: 5 },
  badge: { color: '#9a3412', backgroundColor: '#ffedd5', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, fontSize: 10, fontWeight: '700' },
  detail: { color: '#7c2d12', fontSize: 14, lineHeight: 21 },
});
