import { Pressable, View } from 'react-native';
import { Body, Button, Caption, Card, Checkbox, Chips, Heading, Row, Screen, SectionTitle, Spacer, colors, spacing } from '@farrach/shared';
import { BackHeader } from '@/components/Header';
import { TRACKS, useMusic, type MusicMode, type TrackId } from '@/lib/music';

const MODES: { mode: MusicMode; label: string; hint: string }[] = [
  { mode: 'preparacion', label: 'MODO PREPARACIÓN', hint: 'Concentración y anticipación.' },
  { mode: 'entrenamiento', label: 'MODO ENTRENAMIENTO', hint: 'Beat potente para los ejercicios.' },
  { mode: 'finalizacion', label: 'MODO FINALIZACIÓN', hint: 'Cierre épico y satisfactorio.' },
];
const VOLUMES = [0.2, 0.4, 0.6, 0.8, 1];

export default function Musica() {
  const m = useMusic();
  return (
    <Screen>
      <BackHeader title="Música" />
      <Card>
        <Checkbox checked={m.prefs.enabled} onChange={(enabled) => m.setPrefs({ enabled })}>
          <Heading>Música durante el entrenamiento</Heading>
          <Caption style={{ letterSpacing: 0.3 }}>Música cinematográfica original de FARRACH PERFORMANCE.</Caption>
        </Checkbox>
        <Spacer h={16} />
        <Checkbox checked={m.prefs.cues} onChange={(cues) => m.setPrefs({ cues })}>
          <Heading>Avisos sonoros del cronómetro</Heading>
          <Caption style={{ letterSpacing: 0.3 }}>La música baja automáticamente para que oigas cada aviso.</Caption>
        </Checkbox>
      </Card>
      <SectionTitle>VOLUMEN</SectionTitle>
      <Row gap={spacing.sm} style={{ alignItems: 'flex-end' }}>
        {VOLUMES.map((v, i) => (
          <Pressable key={v} onPress={() => m.setPrefs({ volume: v })} accessibilityRole="button" accessibilityLabel={`Volumen ${Math.round(v * 100)} %`}
            style={{ flex: 1, height: 18 + i * 10, borderRadius: 4, backgroundColor: m.prefs.volume >= v ? colors.gold : colors.card, borderWidth: 1, borderColor: colors.goldDim }} />
        ))}
      </Row>
      <Caption style={{ marginTop: 6 }}>{Math.round(m.prefs.volume * 100)} %</Caption>
      {MODES.map((x) => (
        <View key={x.mode}>
          <SectionTitle>{x.label}</SectionTitle>
          <Body muted style={{ marginBottom: 8 }}>{x.hint}</Body>
          <Chips<TrackId> value={m.prefs.trackFor[x.mode]} onChange={(id) => m.setPrefs({ trackFor: { ...m.prefs.trackFor, [x.mode]: id } })}
            options={TRACKS.map((t) => ({ value: t.id, label: t.title }))} />
        </View>
      ))}
      <SectionTitle>ESCUCHAR</SectionTitle>
      <Row style={{ flexWrap: 'wrap' }}>
        {TRACKS.map((t) => <Button key={t.id} small variant="outline" title={t.title.toUpperCase()} onPress={() => m.preview(t.id)} />)}
      </Row>
      <Spacer h={12} />
      <Row>
        <Button small variant="ghost" title={m.playing ? 'PAUSAR' : 'CONTINUAR'} onPress={() => (m.playing ? m.pause() : m.resume())} />
        <Button small variant="ghost" title="DETENER" onPress={m.stop} />
      </Row>
      <Spacer h={16} />
      <Caption style={{ letterSpacing: 0.3 }}>Pistas provisionales originales. Las composiciones definitivas se incorporarán en próximas versiones.</Caption>
    </Screen>
  );
}
