import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BOCA_NOMBRE_MAX, BOCA_NUMERO_MAX } from '@/lib/boca-conexion';

type Props = {
  numero: string;
  nombre: string;
  editable: boolean;
  onChangeNumero: (value: string) => void;
  onChangeNombre: (value: string) => void;
};

export default function BocaConexion({ numero, nombre, editable, onChangeNumero, onChangeNombre }: Props) {
  return <View style={styles.section}>
    <View style={styles.header}>
      <Ionicons name="git-network-outline" size={20} color="#1263aa" />
      <Text style={styles.title}>Boca de conexion</Text>
      <Text style={styles.optional}>Opcional</Text>
    </View>
    <Text style={styles.hint}>Identifica la boca utilizada y el router o switch al que pertenece.</Text>
    <View style={styles.field}>
      <Text style={styles.label}>Numero de boca</Text>
      <TextInput accessibilityLabel="Numero de boca de conexion" style={[styles.input, !editable && styles.disabled]}
        value={numero} onChangeText={(value) => onChangeNumero(value.replace(/[^0-9]/g, ''))}
        editable={editable} keyboardType="number-pad" maxLength={BOCA_NUMERO_MAX} placeholder="Ej: 24" />
    </View>
    <View style={styles.field}>
      <Text style={styles.label}>Nombre del router o switch</Text>
      <TextInput accessibilityLabel="Nombre del router o switch" style={[styles.input, !editable && styles.disabled]}
        value={nombre} onChangeText={onChangeNombre} editable={editable} maxLength={BOCA_NOMBRE_MAX}
        placeholder="Ej: Switch principal del rack" />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  section: { padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#cfe1ef', backgroundColor: '#f5faff', marginVertical: 12, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: '#1263aa', fontSize: 14, fontWeight: '800', flex: 1 },
  optional: { color: '#64748b', fontSize: 10 },
  hint: { color: '#617487', fontSize: 11, lineHeight: 16 },
  field: { gap: 5 },
  label: { fontSize: 12, fontWeight: '700', color: '#334155' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0f172a', backgroundColor: '#fff' },
  disabled: { backgroundColor: '#edf2f7', color: '#475569' },
});
