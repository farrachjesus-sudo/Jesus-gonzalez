import { router } from 'expo-router';
import { Button, Caption, ListItem, Screen, SectionTitle, Spacer, Title, brand, useSessionUser } from '@farrach/shared';
import Constants from 'expo-constants';

export default function Mas() {
  const { signOut, user } = useSessionUser();
  const go = (p: string) => () => router.push(p as never);
  return (
    <Screen>
      <Title>MÁS</Title>
      <Caption style={{ marginTop: 4, letterSpacing: 0.3 }}>{user.email}</Caption>
      <SectionTitle>NEGOCIO</SectionTitle>
      <ListItem title="Inscripciones" subtitle="Solicitudes, pagos de ₡2.000 y aprobación" onPress={go('/inscripciones')} />
      <ListItem title="Pagos" subtitle="Registro manual e historial" onPress={go('/pagos')} />
      <ListItem title="Ejercicios" subtitle="Biblioteca, fotos y vídeos" onPress={go('/ejercicios')} />
      <SectionTitle>COMUNICACIÓN</SectionTitle>
      <ListItem title="Mensajes" subtitle="Conversaciones con clientes" onPress={go('/mensajes')} />
      <ListItem title="Enviar notificación" subtitle="Avisos y cambios en las rutinas" onPress={go('/notificar')} />
      <ListItem title="Mis notificaciones" subtitle="Solicitudes, reservas y mensajes nuevos" onPress={go('/notificaciones')} />
      <SectionTitle>AJUSTES</SectionTitle>
      <ListItem title="Configuración" subtitle="Precios, cronómetro, contacto y contenido visible" onPress={go('/configuracion')} />
      <ListItem title="Eliminación de cuentas" subtitle="Solicitudes de borrado de datos" onPress={go('/eliminaciones')} />
      <Spacer h={24} />
      <Button variant="ghost" title="CERRAR SESIÓN" onPress={signOut} />
      <Caption style={{ textAlign: 'center', marginTop: 16 }}>{brand.slogan}</Caption>
      <Caption style={{ textAlign: 'center', marginTop: 4, letterSpacing: 0.3 }}>ADMIN · versión {Constants.expoConfig?.version}</Caption>
    </Screen>
  );
}
