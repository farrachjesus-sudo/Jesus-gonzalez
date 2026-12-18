import { ImageBackground, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Body, Button, Caption, ErrorBanner, Label, Spacer, Wordmark, brand, colors, formatCRC, spacing, useAuth, useLoader } from '@farrach/shared';
import { supabase } from '@/lib/supabase';

/**
 * Pantalla de bienvenida cinematográfica.
 * La imagen de fondo es un marcador: sustituye assets/images/welcome.jpg
 * por una fotografía propia o con licencia (boxeo, manoplas, sacos, mancuernas).
 */
const HERO = require('../../../assets/images/welcome.png');

export default function Welcome() {
  const { denied } = useAuth();
  // La cuota se lee de la configuración del negocio (pública): por defecto ₡2.000
  const fee = useLoader(async () => {
    const { data } = await supabase!.from('business_settings').select('registration_fee_crc').eq('id', 1).maybeSingle();
    return (data?.registration_fee_crc as number | undefined) ?? 2000;
  });
  return (
    <ImageBackground source={HERO} style={{ flex: 1, backgroundColor: colors.black }} resizeMode="cover">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,8,8,0.55)' }]} />
      <SafeAreaView style={{ flex: 1, padding: spacing.xl, justifyContent: 'space-between' }}>
        <View style={{ alignItems: 'center', marginTop: spacing.xxl * 2 }}>
          <Wordmark size="lg" />
          <Spacer h={spacing.lg} />
          <Caption style={{ letterSpacing: 3 }}>{brand.slogan}</Caption>
        </View>
        <View>
          <Label style={{ textAlign: 'center', fontSize: 14, letterSpacing: 4 }}>ENTRENA CON PROPÓSITO.</Label>
          <Spacer h={spacing.sm} />
          <Body muted style={{ textAlign: 'center' }}>{brand.pillars}</Body>
          <Spacer h={spacing.xl} />
          <ErrorBanner message={denied} />
          <Button title="INICIAR SESIÓN" onPress={() => router.push('/login')} />
          <Spacer h={spacing.md} />
          <Button title="SOLICITAR INSCRIPCIÓN" variant="outline" onPress={() => router.push('/register')} />
          <Spacer h={spacing.lg} />
          <Caption style={{ textAlign: 'center', color: colors.gold }}>
            INSCRIPCIÓN: {formatCRC(fee.data ?? 2000)}
          </Caption>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}
