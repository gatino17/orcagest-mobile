import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

type Props = { descripcion: string; centro?: string };

export default function ObservacionArmado({ descripcion, centro }: Props) {
  const [visible, setVisible] = useState(false);
  const texto = String(descripcion || '').trim();
  if (!texto) return null;
  const cerrar = () => setVisible(false);

  return <View style={styles.section}>
    <View style={styles.row}>
      <Text style={styles.label}>Observacion</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Ver observacion del armado"
        hitSlop={8} onPress={() => setVisible(true)}
        style={({ pressed }) => [styles.ver, pressed && styles.pressed]}>
        <Ionicons name="eye-outline" size={17} color="#1263aa" />
        <Text style={styles.verText}>Ver</Text>
      </Pressable>
    </View>
    {visible && <Modal visible transparent animationType="fade" onRequestClose={cerrar}>
      <View style={styles.overlay}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.kicker}>ARMADO FINALIZADO</Text>
              <Text style={styles.title} accessibilityRole="header">Observacion del armado</Text>
              {!!centro && centro !== '-' && <Text style={styles.centro}>{centro}</Text>}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar observacion" hitSlop={10}
              style={styles.closeIcon} onPress={cerrar}>
              <Ionicons name="close-outline" size={24} color="#475569" />
            </Pressable>
          </View>
          <View style={styles.readOnly}>
            <Ionicons name="lock-closed-outline" size={13} color="#567083" />
            <Text style={styles.readOnlyText}>Solo lectura</Text>
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
            <Text selectable style={styles.description}>{texto}</Text>
          </ScrollView>
          <View style={styles.footer}>
            <Pressable accessibilityRole="button" onPress={cerrar}
              style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}>
              <Text style={styles.closeText}>Cerrar</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>}
  </View>;
}

const styles = StyleSheet.create({
  section: { marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  label: { fontSize: 10, fontWeight: '900', color: '#567083', textTransform: 'uppercase', letterSpacing: 0.35 },
  ver: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8,
    borderWidth: 1, borderColor: '#b9d5e7', borderRadius: 10, backgroundColor: '#f0f7fd' },
  verText: { fontSize: 12, fontWeight: '800', color: '#1263aa' },
  pressed: { opacity: 0.7 },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: 'rgba(8,26,45,0.65)' },
  dialog: { width: '100%', maxWidth: 560, maxHeight: '85%', borderRadius: 18, backgroundColor: '#fff', overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 18,
    borderBottomWidth: 1, borderBottomColor: '#dce7f0', backgroundColor: '#f0f7fd' },
  headerText: { flex: 1, gap: 4 },
  kicker: { fontSize: 10, fontWeight: '800', color: '#15803d', letterSpacing: 0.8 },
  title: { fontSize: 18, fontWeight: '800', color: '#244361' },
  centro: { fontSize: 13, color: '#567083' },
  closeIcon: { padding: 4 },
  readOnly: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 18, paddingTop: 12 },
  readOnlyText: { fontSize: 11, color: '#567083', fontWeight: '600' },
  scroll: { flexShrink: 1 },
  content: { padding: 18, paddingTop: 12 },
  description: { fontSize: 14, lineHeight: 22, color: '#334155' },
  footer: { alignItems: 'flex-end', padding: 14, borderTopWidth: 1, borderTopColor: '#e2e8f0' },
  closeButton: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: 10, backgroundColor: '#1263aa' },
  closeText: { fontSize: 13, fontWeight: '800', color: '#fff' },
});
