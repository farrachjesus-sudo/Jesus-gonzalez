-- =====================================================================
-- FARRACH PERFORMANCE · Biblioteca inicial de ejercicios y contenido
-- Contenido de catálogo (no son datos de clientes). Editable desde ADMIN.
-- =====================================================================

insert into public.exercise_categories (slug, name, workout_category, sort_order) values
  ('boxeo_tecnico',      'Boxeo técnico',          'boxeo',              1),
  ('fuerza_hipertrofia', 'Fuerza e hipertrofia',   'fuerza',             2),
  ('preparacion_fisica', 'Preparación física',     'preparacion_fisica', 3),
  ('funcional_hiit',     'Funcional y HIIT',       'hiit',               4),
  ('movilidad',          'Movilidad y control',    'funcional',          5);

with c as (select id, slug from public.exercise_categories)
insert into public.exercises
  (category_id, name, description, instructions, common_errors, default_duration_s, default_rest_s,
   default_sets, default_reps, level)
select c.id, e.name, e.description, e.instructions, e.common_errors, e.dur, e.rest, e.sets, e.reps,
       e.level::public.training_level
from c join (values
  -- BOXEO TÉCNICO
  ('boxeo_tecnico', 'Guardia', 'Posición base del boxeo.',
   'Pies al ancho de hombros, pie adelantado ligeramente hacia dentro. Manos a la altura de las mejillas, codos cerrados protegiendo el costado, mentón abajo.',
   'Bajar las manos al cansarse. Abrir los codos. Apoyar todo el peso en los talones.', 60, 30, null, null, 'inicial'),
  ('boxeo_tecnico', 'Jab', 'Golpe recto con la mano adelantada.',
   'Desde la guardia, extiende el brazo adelantado en línea recta rotando el puño al final. Regresa por el mismo camino a la guardia. La otra mano protege la cara.',
   'Bajar la mano antes de golpear. No regresar a la guardia. Inclinar el tronco hacia delante.', 60, 30, null, null, 'inicial'),
  ('boxeo_tecnico', 'Cross', 'Golpe recto con la mano retrasada.',
   'Rota cadera y hombros, gira el talón trasero y extiende el brazo en línea recta. Regresa a la guardia con control.',
   'Golpear solo con el brazo, sin rotación. Levantar el mentón. Perder el equilibrio.', 60, 30, null, null, 'inicial'),
  ('boxeo_tecnico', 'Jab-Cross', 'Combinación básica uno-dos.',
   'Guardia alta, jab y cross encadenados con rotación controlada de cadera y hombros y regreso a la posición inicial.',
   'Cruzar los pies. Dejar caer la guardia entre golpes.', 60, 30, null, null, 'inicial'),
  ('boxeo_tecnico', 'Gancho', 'Golpe circular corto.',
   'Codo a 90°, rota sobre el pie del mismo lado y lleva el puño en arco horizontal. El brazo se mueve con el tronco.',
   'Abrir demasiado el brazo. Telegrafiar el golpe echándose hacia atrás.', 60, 30, null, null, 'intermedio'),
  ('boxeo_tecnico', 'Uppercut', 'Golpe ascendente.',
   'Flexiona ligeramente las rodillas, impulsa con las piernas y lleva el puño hacia arriba con la palma mirando hacia ti.',
   'Bajar la mano antes de golpear. Golpear con el brazo extendido.', 60, 30, null, null, 'intermedio'),
  ('boxeo_tecnico', 'Defensa: bloqueos y esquivas', 'Trabajo defensivo básico.',
   'Bloquea con antebrazos y guantes, esquiva con flexión de rodillas y movimiento de cintura. Mantén la vista al frente.',
   'Cerrar los ojos. Agacharse doblando solo la espalda.', 60, 30, null, null, 'intermedio'),
  ('boxeo_tecnico', 'Desplazamientos', 'Juego de pies en todas las direcciones.',
   'Paso corto con el pie de la dirección del movimiento, el otro acompaña. Nunca cruces los pies; mantén la guardia.',
   'Cruzar o juntar los pies. Saltar en lugar de deslizar.', 60, 30, null, null, 'inicial'),
  ('boxeo_tecnico', 'Combinaciones 1-2-3', 'Jab, cross y gancho.',
   'Encadena jab, cross y gancho de mano adelantada manteniendo la base y regresando a la guardia.',
   'Perder la base tras el gancho. Bajar la mano trasera.', 60, 30, null, null, 'intermedio'),
  ('boxeo_tecnico', 'Trabajo con saco', 'Potencia y resistencia en el saco.',
   'Golpea a distancia correcta, muévete alrededor del saco y combina golpes con desplazamientos. Respira en cada golpe.',
   'Empujar el saco en lugar de golpear. Quedarse estático.', 120, 60, null, null, 'intermedio'),
  ('boxeo_tecnico', 'Trabajo con manoplas', 'Precisión y reacción con el entrenador.',
   'Responde a las indicaciones del entrenador con golpes precisos y vuelve a la guardia. Únicamente con supervisión.',
   'Anticiparse a la indicación. Golpear sin control.', 120, 60, null, null, 'intermedio'),
  ('boxeo_tecnico', 'Coordinación de pies en escalera', 'Agilidad específica.',
   'Recorre la escalera con apoyos rápidos y cortos sobre la punta de los pies, brazos en guardia.',
   'Mirar al suelo todo el tiempo. Apoyos pesados.', 45, 30, null, null, 'inicial'),
  ('boxeo_tecnico', 'Acondicionamiento pugilístico', 'Golpeo continuo al aire con desplazamiento.',
   'Golpes rectos continuos con desplazamiento lateral. Ritmo constante y técnica antes que velocidad.',
   'Sacrificar la técnica por la velocidad.', 60, 30, null, null, 'intermedio'),
  -- FUERZA E HIPERTROFIA
  ('fuerza_hipertrofia', 'Sentadillas', 'Ejercicio básico de tren inferior.',
   'Pies al ancho de los hombros, controla la bajada y mantén una postura estable. Rodillas en la línea de los pies.',
   'Rodillas hacia dentro. Despegar los talones. Redondear la espalda.', 60, 30, 4, 10, 'inicial'),
  ('fuerza_hipertrofia', 'Peso muerto', 'Bisagra de cadera con carga.',
   'Barra pegada a las piernas, espalda neutra, empuja el suelo y extiende cadera y rodillas a la vez.',
   'Redondear la zona lumbar. Alejar la barra del cuerpo.', null, 120, 4, 6, 'intermedio'),
  ('fuerza_hipertrofia', 'Press de banca', 'Empuje horizontal.',
   'Escápulas retraídas, pies firmes, baja la barra controlada al pecho y empuja en línea recta. Siempre con asistencia en cargas altas.',
   'Rebotar la barra en el pecho. Despegar la cadera.', null, 120, 4, 8, 'intermedio'),
  ('fuerza_hipertrofia', 'Press militar', 'Empuje vertical.',
   'Abdomen y glúteos activos, empuja la barra por encima de la cabeza sin arquear la espalda.',
   'Hiperextender la zona lumbar.', null, 90, 4, 8, 'intermedio'),
  ('fuerza_hipertrofia', 'Remo con barra', 'Tracción horizontal.',
   'Tronco inclinado y espalda neutra, lleva la barra al abdomen juntando escápulas.',
   'Usar impulso con la espalda. Encoger los hombros.', null, 90, 4, 10, 'intermedio'),
  ('fuerza_hipertrofia', 'Dominadas', 'Tracción vertical.',
   'Agarre prono, desde brazos extendidos tira llevando el pecho a la barra. Baja controlado.',
   'Balancearse. Recorrido incompleto.', null, 120, 4, 6, 'avanzado'),
  ('fuerza_hipertrofia', 'Zancadas', 'Trabajo unilateral de piernas.',
   'Paso largo, baja hasta que ambas rodillas formen 90° y empuja con el talón delantero.',
   'Rodilla delantera hacia dentro. Tronco inclinado.', 60, 30, 3, 10, 'inicial'),
  ('fuerza_hipertrofia', 'Press con mancuernas', 'Empuje con mancuernas.',
   'Baja las mancuernas controladas a la altura del pecho y empuja manteniendo las muñecas firmes.',
   'Chocar las mancuernas. Perder el control en la bajada.', null, 90, 3, 10, 'inicial'),
  ('fuerza_hipertrofia', 'Hip thrust', 'Extensión de cadera.',
   'Espalda alta apoyada en el banco, empuja la cadera hacia arriba apretando glúteos, mentón al pecho.',
   'Hiperextender la zona lumbar.', null, 90, 4, 10, 'intermedio'),
  -- PREPARACIÓN FÍSICA
  ('preparacion_fisica', 'Elevaciones de rodillas', 'Resistencia cardiovascular.',
   'Mantén el tronco estable y realiza movimientos controlados llevando las rodillas a la altura de la cadera.',
   'Inclinar el tronco hacia atrás.', 60, 30, null, null, 'inicial'),
  ('preparacion_fisica', 'Desplantes laterales', 'Fuerza y movilidad lateral.',
   'Paso amplio, cadera atrás y pecho firme. Regresa al centro empujando con la pierna flexionada.',
   'Rodilla por delante de la punta del pie. Redondear la espalda.', 60, 30, null, null, 'inicial'),
  ('preparacion_fisica', 'Saltos a la comba', 'Coordinación y resistencia.',
   'Saltos cortos sobre la punta de los pies, codos cerca del cuerpo, giro desde las muñecas.',
   'Saltar demasiado alto. Mover los brazos en exceso.', 60, 30, null, null, 'inicial'),
  ('preparacion_fisica', 'Sprints cortos', 'Velocidad.',
   'Aceleraciones de 10 a 20 metros con recuperación completa.',
   'No calentar previamente.', 20, 60, null, null, 'intermedio'),
  ('preparacion_fisica', 'Reacción a estímulos', 'Reflejos y agilidad.',
   'Desde la guardia, reacciona con desplazamiento o golpe a la señal visual o sonora del entrenador.',
   'Anticiparse a la señal.', 45, 30, null, null, 'intermedio'),
  ('preparacion_fisica', 'Equilibrio unipodal', 'Estabilidad y control corporal.',
   'Apóyate en una pierna con la rodilla ligeramente flexionada; mantén la cadera nivelada.',
   'Bloquear la rodilla. Mirar al suelo.', 30, 15, null, null, 'inicial'),
  -- FUNCIONAL Y HIIT
  ('funcional_hiit', 'Mountain climbers', 'Trabajo de core y cardiovascular.',
   'Manos debajo de los hombros y abdomen firme. Lleva las rodillas al pecho alternando con ritmo.',
   'Elevar demasiado la cadera. Manos adelantadas a los hombros.', 60, 30, null, null, 'inicial'),
  ('funcional_hiit', 'Burpees', 'Ejercicio global de alta intensidad.',
   'Baja a plancha, pecho cerca del suelo, regresa los pies y salta con los brazos arriba. Adapta el ritmo a tu nivel.',
   'Caer de golpe al suelo. Arquear la espalda en la plancha.', 45, 30, null, null, 'intermedio'),
  ('funcional_hiit', 'Plancha', 'Estabilidad del core.',
   'Antebrazos bajo los hombros, cuerpo en línea recta de cabeza a talones, abdomen y glúteos activos.',
   'Hundir la cadera. Contener la respiración.', 45, 30, null, null, 'inicial'),
  ('funcional_hiit', 'Saltos al cajón', 'Potencia de piernas.',
   'Salta con ambos pies y aterriza suave con las rodillas flexionadas. Baja caminando.',
   'Aterrizar con las piernas rígidas. Cajón demasiado alto.', 40, 40, null, null, 'intermedio'),
  ('funcional_hiit', 'Sentadilla con salto', 'Potencia y resistencia.',
   'Sentadilla controlada seguida de salto vertical y aterrizaje amortiguado.',
   'Aterrizar sin flexionar las rodillas.', 40, 30, null, null, 'intermedio'),
  ('funcional_hiit', 'Kettlebell swing', 'Bisagra de cadera explosiva.',
   'Empuja con la cadera, brazos relajados, la pesa sube hasta la altura del pecho.',
   'Levantar con los brazos. Redondear la espalda.', 40, 30, null, null, 'intermedio'),
  -- MOVILIDAD
  ('movilidad', 'Movilidad de cadera', 'Rango de movimiento de cadera.',
   'Círculos y aperturas de cadera controladas, sin dolor.',
   'Forzar el rango.', 45, 15, null, null, 'inicial'),
  ('movilidad', 'Movilidad torácica', 'Rotación de la columna dorsal.',
   'En cuadrupedia, rota el tronco llevando el codo hacia el techo y regresa.',
   'Rotar desde la zona lumbar.', 45, 15, null, null, 'inicial')
) as e(cat, name, description, instructions, common_errors, dur, rest, sets, reps, level)
  on e.cat = c.slug;

-- Rutina de catálogo inspirada en la pantalla de referencia (sin cliente asignado)
with t as (
  insert into public.workout_templates (name, goal, category, level, description, work_s, rest_s, cycles, prep_s)
  values ('Circuito FARRACH', 'Técnica, resistencia y control corporal', 'hiit', 'inicial',
          'Circuito base que combina fundamentos del boxeo y preparación física.', 60, 30, 3, 10)
  returning id
)
insert into public.workout_template_exercises (template_id, exercise_id, position, duration_s)
select t.id, e.id, x.pos, 60
from t
cross join (values
  ('Jab-Cross', 1), ('Sentadillas', 2), ('Desplantes laterales', 3),
  ('Elevaciones de rodillas', 4), ('Mountain climbers', 5)
) as x(name, pos)
join public.exercises e on e.name = x.name;

insert into public.content_blocks (key, title, body, sort_order) values
  ('mensaje_inicio', 'ENTRENA CON PROPÓSITO.', 'TÉCNICA ANTES QUE INTENSIDAD.', 1),
  ('filosofia', 'TÉCNICA · FORTALEZA · SEGURIDAD',
   'Un coach que te entiende, te cuida y te ayuda a alcanzar tu máximo potencial.', 2);

insert into public.service_prices (name, description, amount_crc, mode, sort_order, is_active) values
  ('Inscripción', 'Pago único de inscripción a FARRACH PERFORMANCE.', 2000, null, 0, true);
