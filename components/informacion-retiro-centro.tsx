import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GpsRetiro } from '@/lib/retiro-centro';

export function DatosOperativosRetiro({ baseTierra, radares }: { baseTierra: string; radares: string }) {
  return <View style={styles.row}>
    <View style={styles.item}><Text style={styles.label}>Base tierra</Text><Text style={styles.value}>{baseTierra === 'si' ? 'Si' : baseTierra === 'no' ? 'No' : 'Sin registro'}</Text></View>
    <View style={styles.item}><Text style={styles.label}>Cantidad de radares</Text><Text style={styles.value}>{radares || 'Sin registro'}</Text></View>
  </View>;
}

export function GpsRetiroCentro({ gps, cargando, aviso }: { gps: GpsRetiro; cargando: boolean; aviso: string }) {
  return <View style={styles.gps}>
    <View style={styles.header}><Ionicons name="location-outline" size={16} color="#1d4ed8" /><Text style={styles.title}>GPS</Text><Text style={styles.readonly}>Solo consulta</Text></View>
    {gps.puntos.map((punto, i) => <View key={i} style={styles.row}>
      <View style={styles.item}><Text style={styles.label}>Latitud{gps.puntos.length > 1 ? ` ${i + 1}` : ''}</Text><Text selectable style={styles.value}>{punto.lat}</Text></View>
      <View style={styles.item}><Text style={styles.label}>Longitud{gps.puntos.length > 1 ? ` ${i + 1}` : ''}</Text><Text selectable style={styles.value}>{punto.lng}</Text></View>
    </View>)}
    {cargando ? <Text style={styles.hint}>Consultando GPS del centro...</Text>
      : !gps.puntos.length && !aviso ? <Text style={styles.hint}>Sin GPS registrado en instalacion o mantencion.</Text> : null}
    {!!gps.origen && <Text style={styles.hint}>Desde {gps.origen.toLowerCase()}{gps.fecha ? ` - ${gps.fecha.slice(0, 10).split('-').reverse().join('/')}` : ''}</Text>}
    {!!aviso && <Text style={styles.warning}>{aviso}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  item: { flex: 1, borderWidth: 1, borderColor: '#dbeafe', borderRadius: 10, backgroundColor: '#fff', paddingHorizontal: 9, paddingVertical: 8, gap: 3 },
  label: { color: '#64748b', fontSize: 10.5, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.3 },
  value: { color: '#0f172a', fontSize: 12.5, fontWeight: '700' },
  gps: { borderTopWidth: 1, borderTopColor: '#dbeafe', paddingTop: 10, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { color: '#1d4ed8', fontWeight: '800', fontSize: 12.5 },
  readonly: { marginLeft: 'auto', color: '#64748b', fontSize: 10 },
  hint: { color: '#64748b', fontSize: 11 },
  warning: { color: '#b45309', fontSize: 11 },
});
