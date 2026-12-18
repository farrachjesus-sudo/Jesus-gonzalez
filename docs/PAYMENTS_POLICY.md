# Política de pagos y Google Play

## Situación actual
- La inscripción de **₡2.000** (pago único, no mensualidad) y las tarifas de sesiones se pagan **fuera de la app** (efectivo, SINPE Móvil, transferencia…).
- La app **no cobra**: el entrenador registra el pago manualmente en FARRACH PERFORMANCE ADMIN y la base de datos solo permite aprobar la inscripción si existe un pago registrado por un administrador.
- La app de clientes muestra el importe y las instrucciones; no incluye botones de pago ni enlaces a pasarelas.

## Análisis frente a la Política de Pagos de Google Play
Google Play exige su sistema de facturación para **bienes y servicios digitales** consumidos dentro de la app (suscripciones a contenido, funciones premium, entrenamientos digitales). Excluye los **bienes y servicios físicos**, como membresías de gimnasio o servicios prestados en persona.

| Concepto | Naturaleza | ¿Google Play Billing? |
|---|---|---|
| Inscripción ₡2.000 a los servicios presenciales de FARRACH PERFORMANCE | Alta en un servicio físico (entrenamiento en persona) | No, mientras la inscripción dé acceso al servicio presencial y la app sea la herramienta de apoyo |
| Sesiones 1:1, grupos reducidos, paquetes presenciales | Servicio físico | No |
| Una suscripción a rutinas o vídeos usables **sin** entrenar en persona | Contenido digital | **Sí** — requeriría Play Billing |
| Desbloquear funciones de la app pagando dentro de ella | Digital | **Sí** |

**Conclusión provisional**: el modelo actual (pago presencial registrado manualmente) es compatible porque no hay ninguna compra dentro de la app y lo que se paga es un servicio físico. Antes de integrar cualquier pasarela de pago o vender contenido digital, revisar de nuevo la política vigente (Centro de políticas de Google Play → *Pagos*) y, si procede, consultar a un asesor.

## Recomendaciones para la ficha y la revisión
- En la descripción de Play, presentar la app como herramienta para clientes de un servicio de entrenamiento presencial.
- En las instrucciones para revisores, explicar que la inscripción se paga en persona y que la cuenta de demostración ya está activada.

## Futuras integraciones (Costa Rica)
El esquema (`payments.method`, `reference`, `status`) ya admite otros métodos. Una integración automática (p. ej. una pasarela con tarjetas o SINPE) debería confirmar el pago **en el servidor** (Edge Function con webhook firmado del proveedor) antes de insertar en `payments`. Nunca marcar pagos como realizados desde la app.

## Pago por SINPE Móvil (implementado)
- La app de clientes muestra el número SINPE configurado (`business_settings.sinpe_number`) y el importe.
- El cliente declara su pago con la **referencia** del comprobante (`client_declare_payment`). Eso no cambia el estado de la inscripción.
- Solo el administrador confirma el pago: comprueba el movimiento en su banca y lo registra (`admin_register_registration_payment`).
- El asistente de la app no confirma pagos ni muestra mensajes de «pago con éxito» automáticos.
