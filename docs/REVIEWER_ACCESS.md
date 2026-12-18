# Acceso para revisores de Google Play

Google Play permite indicar credenciales e instrucciones para revisar las partes de la app que requieren inicio de sesión (*Contenido de la app → Acceso a la app*).

## Preparar la cuenta (datos ficticios)
1. En Supabase → *Authentication → Users → Add user*: correo de demostración (p. ej. `revision@TU-DOMINIO`), contraseña **generada solo para la revisión**, *Auto confirm user* activado.
2. Edita el correo en `supabase/scripts/demo_reviewer.sql` y ejecútalo en el editor SQL. Crea:
   - Cliente activo «Cliente Demostración» (datos ficticios).
   - Rutina «Circuito FARRACH» con tiempos cortos (20 s trabajo / 10 s descanso / 2 ciclos) para comprobar el cronómetro en ~3 minutos.
   - Seis registros de progreso ficticios (gráficos), una sesión grupal futura para reservar y una notificación.
3. No uses nunca una cuenta de un cliente real. La contraseña solo se escribe en Play Console (no en el repositorio, ni en correos, ni en el código).
4. Tras la revisión, cambia la contraseña o elimina la cuenta.

El script se ha probado en la base de datos local (`npm run test:db`).

## Texto para Play Console (Acceso a la app → Añadir instrucciones)
**Nombre**: Cuenta de cliente de demostración

**Usuario**: `[CORREO DE DEMOSTRACIÓN]`
**Contraseña**: `[CONTRASEÑA DE REVISIÓN]`

**Instrucciones**:
> FARRACH PERFORMANCE es la app para clientes de un servicio de entrenamiento presencial (boxeo técnico, fuerza y preparación física) en Costa Rica. Las cuentas nuevas se crean con «Solicitar inscripción» y las activa el entrenador después de recibir en persona el pago de la inscripción (₡2.000); la app no procesa pagos.
>
> La cuenta de demostración ya está activa y contiene datos ficticios:
> 1. Toca «INICIAR SESIÓN» e introduce las credenciales.
> 2. En Inicio verás «MI ENTRENAMIENTO DE HOY» (Circuito FARRACH). Toca «INICIAR ENTRENAMIENTO», elige intensidad y pulsa «Iniciar»: el cronómetro circular recorre preparación, trabajo y descanso (tiempos reducidos para la revisión). Puedes pausar, continuar, reiniciar o finalizar.
> 3. «Mi evolución» muestra los gráficos de progreso. «Calendario» permite reservar la sesión grupal de demostración. «Mi entrenador» abre el chat.
> 4. La eliminación de cuenta está en el icono de perfil → «Eliminar mi cuenta».
