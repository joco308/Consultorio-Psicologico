# AGENTS.md — Sistema de Gestión de Citas y Atención Psicológica

## 1. Misión y alcance

Desarrollar un frontend seguro, mantenible, accesible y responsive para un consultorio psicológico. El sistema administra cuentas, pacientes, disponibilidad, citas, tarifas, pagos, comprobantes, QR e información clínica. La privacidad clínica es prioritaria. No es un sistema de diagnóstico automático, facturación, reembolsos ni reportes administrativos (CU-07 fuera de alcance).

Stack establecido: Vite, React, TypeScript, React Server Components (RSC), Supabase Auth, PostgreSQL, Supabase Data API y Storage. No introducir Next.js, Express, un ORM, otro backend ni dependencias sin necesidad justificada. La existencia de soporte RSC/Server Actions depende del framework concreto instalado; verificarlo en el repositorio, no asumir que Vite estándar lo incorpora.

### Fuentes de verdad

1. Reglas funcionales: `reglas_negocio_sistema_consultoria_psicologica_corregidas.md` (RN-001–RN-076, CU-01–CU-25, PD-01–PD-05). Mantener este documento en el repositorio, preferiblemente en `docs/`.
2. Contrato técnico objetivo: `supabase/migrations/20261204_backend_supabase.sql` (archivo entregado como `backend_supabase.sql`) y `supabase/functions/crear-paciente/index.ts`. Verificar que se hayan aplicado y desplegado; después regenerar tipos desde la BD real. El esquema desplegado, GRANT, RLS, triggers, RPC y Storage son la autoridad técnica de ejecución.
3. Convenciones y restricciones de este archivo; código existente y configuración del proyecto.

Las reglas actualizadas prevalecen sobre decisiones funcionales anteriores. El esquema real determina qué operaciones son técnicamente posibles; si contradice una regla, registrar el conflicto y proponer una migración revisable. Nunca resolver una contradicción ampliando permisos en el cliente, simulando éxito o usando credenciales privilegiadas. Si falta una fuente, declarar la limitación; no inventar columnas, endpoints o permisos.

## 2. Protocolo de trabajo del agente

- Antes de editar, inspeccionar `package.json`, lockfile, scripts, `tsconfig`, configuración Vite, rutas, componentes existentes, mecanismo RSC y contratos Supabase. Buscar AGENTS.md más específicos dentro del directorio afectado.
- Para cada tarea, identificar actor, CU/RN aplicables, tablas, permisos, estados, validaciones, dependencias y criterios de aceptación. Reutilizar patrones existentes.
- Implementar el cambio mínimo coherente, sin refactorizaciones ajenas, sin borrar cambios del usuario, sin modificar archivos generados ni secretos. No modificar `src/framework/`.
- No instalar librerías, cambiar stack, ejecutar migraciones remotas, desplegar, modificar datos reales ni relajar seguridad sin autorización. Preparar SQL versionado para revisión cuando sea necesario.
- Ejecutar los scripts reales de lint, typecheck, tests y build que estén disponibles con el gestor indicado por el lockfile. No inventar comandos existentes ni declarar pruebas que no se ejecutaron.
- Entregar resumen de cambios, archivos afectados, RN/CU cubiertos, validaciones realizadas y bloqueos. Distinguir implementación real, propuesta y funcionalidad pendiente.

## 3. Arquitectura frontend

```text
src/
├── assets/
├── components/
│   ├── ui/                 # Button, Input, Card, Dialog, Badge, Alert...
│   └── layout/             # Layout, navegación, cabecera, sidebar
├── features/
│   ├── auth/
│   ├── usuarios/
│   ├── pacientes/
│   ├── psicologos/
│   ├── disponibilidades/
│   ├── citas/
│   ├── pagos/
│   ├── tarifas/
│   ├── qr-pagos/
│   ├── comprobantes/
│   ├── historiales-clinicos/
│   ├── resumenes-clinicos/
│   └── auditoria/          # Solo si se solicita UI administrativa
├── framework/              # Motor SSR/RSC: NO MODIFICAR
├── lib/
│   ├── supabase/           # Clientes separados por entorno
│   ├── auth/               # Sesión, identidad, autorización
│   ├── validation/         # Validadores transversales
│   └── utils/              # Fechas, moneda, errores
├── index.css
└── root.tsx
```

Cada feature crea únicamente los archivos que necesite:

```text
features/citas/
├── components/
│   ├── CitasList.tsx       # RSC: lectura y renderizado
│   └── AgendarCitaForm.tsx # Cliente: interacción
├── actions.ts             # Mutaciones del servidor, si framework soporta
├── queries.ts             # Lecturas del servidor
├── types.ts               # Contratos de dominio
├── validation.ts          # Validación de entradas y reglas puras
└── __tests__/             # Según runner existente
```

### Límites de componentes y dependencias

- RSC por defecto para lectura de datos, composición de pantallas y contenido sin interacción. No usar hooks de cliente, eventos DOM ni APIs del navegador en RSC.
- Usar `"use client"` solo en fronteras interactivas cuando el framework lo reconozca: formularios, filtros, diálogos, calendario, carga de archivos. No convertir layouts completos en cliente por comodidad.
- Usar `"use server"` únicamente bajo el mecanismo de Server Functions/Actions realmente soportado. Toda acción es un punto de entrada no confiable: autenticar, autorizar, validar y ejecutar la operación.
- Si el repositorio es SPA sin infraestructura RSC real, no simular Server Components/Actions con directivas inertes. Mantener el acceso por Data API con RLS, utilizar RPC para operaciones críticas y documentar el impedimento; no tocar `framework/` para improvisar soporte.
- No importar módulos exclusivos del servidor desde componentes cliente (salvo referencias de acciones que el framework compile correctamente). Props serializables, mínimas, sin tokens ni objetos clínicos innecesarios.
- `queries.ts`: consultas explícitas, manejo de errores, proyección de columnas; sin efectos de escritura. `actions.ts`: autorización, validación, mutación, respuesta tipada y refresco de datos mediante mecanismo real. `components/ui`: presentación sin reglas específicas del negocio ni acceso directo a Supabase.
- Dependencias preferidas: features → componentes compartidos/lib; no dependencias circulares. Exportar contratos públicos de módulos cuando sea útil; evitar importaciones profundas entre dominios.
- TypeScript estricto según configuración; evitar `any`, aserciones inseguras y duplicación de tipos. Usar tipos de BD generados si existen; separar Row/Insert/Update, DTO de UI y payload de acciones. No editar tipos generados manualmente.
- Nombres: tablas/columnas reales en español y snake_case, componentes PascalCase, funciones camelCase; interfaz en español. Usar alias solo si están configurados.

## 4. Seguridad, sesión y acceso a datos

- Supabase Auth gestiona correo y contraseña. `auth.users.id` corresponde a `public.usuarios.auth_user_id`; resolver el perfil, `rol_id`, `roles.nombre`, `activo` y el ID de paciente/psicólogo cuando aplique. El UID de Auth no equivale al ID entero del perfil.
- Roles de aplicación: Paciente, Psicologo y Administrador (recepcionista es una función del mismo rol, no un cuarto rol). Verificar nombres exactos y normalización del catálogo real. `authenticated` es un rol de PostgreSQL, no un rol funcional.
- El registro público crea exclusivamente pacientes por trigger, con metadatos `nombres`, `apellidos`, `ci`, `telefono`, `fecha_nacimiento`, `direccion`; usar correo y contraseña en Auth. Nunca aceptar `rol_id`, `activo` ni privilegios desde metadatos controlados por el cliente. No crear perfiles por duplicado desde frontend.
- Alta administrativa de pacientes: usar la Edge Function `crear-paciente` suministrada; verifica JWT y `mi_contexto`, invita por correo mediante Auth Admin y no sustituye la sesión del administrador. No usar `signUp` desde la sesión administrativa. Configurar SMTP/redirect de invitación y pantalla de establecimiento de contraseña. Alta inicial de psicólogos/admin solo por operador de confianza mediante Auth Admin API y `app_metadata.consultorio_rol`; nunca incluir este atributo en autorregistro.
- Validar identidad en servidor según APIs de Auth disponibles (por ejemplo, identidad verificada con getUser o claims verificados compatibles). Nunca confiar en un rol recibido por formulario, localStorage, metadata editable ni una sesión no verificada. Manejar confirmación de correo, perfil ausente, usuario desactivado, sesión expirada y cierre de sesión.
- Usar URL y clave publishable/anon con sesión del usuario para consultas habituales: RLS debe operar con su identidad. No usar service_role para eludir RLS. Secretos solo en servidor, nunca `VITE_*` para claves privadas, ni logs, bundle, props o repositorio. Si el framework no ofrece ejecución de servidor confiable, no colocar secretos en el frontend.
- GRANT, RLS y restricciones de PostgreSQL son la barrera de seguridad. Ocultar botones y proteger rutas es UX, no autorización. Revalidar cada lectura/mutación sensible; denegar por defecto. No exponer `rls_privado` mediante Data API.
- Usar cliente Supabase y consultas parametrizadas; seleccionar columnas concretas, filtrar, ordenar y paginar en servidor. No hacer `select('*')` sobre datos clínicos o usuarios sensibles. Evitar N+1.
- Aislar sesiones/cookies por petición SSR; no usar cache global compartida para datos privados. No almacenar datos clínicos en localStorage, analytics, errores públicos o telemetría. No usar información real de pacientes en fixtures.
- No presentar UUID, CI, observaciones privadas ni rutas de archivos si no son necesarios. Escapar texto; evitar HTML sin sanitizar. No mostrar errores SQL crudos o detalles de infraestructura a usuarios.

## 5. Matriz funcional objetivo (reglas actualizadas)

| Dominio | Paciente | Psicólogo | Administrador |
|---|---|---|---|
| Cuenta | Autorregistro, sesión, perfil propio según contrato | Sesión, perfil propio según contrato | Sesión, alta/gestión administrativa de pacientes |
| Disponibilidad | Consultar horarios ofrecidos | Consultar disponibilidad/agenda | Consultar y modificar horarios |
| Citas | Crear, consultar propias, confirmar, reprogramar y cancelar según plazos | Consultar agenda e historial relacionados | Crear por paciente, consultar, confirmar, reprogramar y cancelar según plazos |
| Pagos | Consultar propios, QR, monto y enviar evidencia | Sin gestión administrativa de pagos; no exponer datos financieros sin permiso explícito | Consultar, revisar y cambiar estado; no crear manualmente el pago asociado |
| Tarifa | Consultar monto/tarifa para agendar | Sin edición | Consultar y editar tarifa única |
| QR | Consultar vigente | Sin gestión | Subir nueva imagen, mantener anteriores |
| Historial clínico | Sin acceso al historial completo | Crear, leer, actualizar de pacientes autorizados | Sin acceso |
| Sesiones, diagnósticos, indicaciones | No acceso directo; solo información autorizada en resumen | Gestión clínica de acuerdo con relación y permisos | Sin acceso |
| Resumen clínico | Consultar únicamente el autorizado | Autorización/publicación pendiente de PD-02 | Sin acceso |
| Auditoría | Sin acceso directo | Sin acceso directo general | Solo información administrativa no clínica sensible |

Las operaciones de perfil y auditoría que no estén detalladas en las RN se limitan al contrato existente y a mínimo privilegio; no introducir nuevas funciones por iniciativa propia. La migración suministrada implementa esta matriz con los límites provisionales PD-01–PD-05. No afirmar que está desplegada hasta comprobarlo.

## 6. Reglas obligatorias de citas y disponibilidad

RN-012–RN-028, RN-064–RN-069, RN-076.

- Disponibilidad: bloques de inicio/fin por psicólogo; derivar horas individuales de 60 minutos en hora exacta, dentro de bloque habilitado, sin cita activa. No marcar todo el bloque como ocupado por una cita de una hora. No mostrar otras citas de pacientes para calcular huecos: obtener disponibilidad efectiva mediante consulta/RPC segura que no revele identidades.
- Zona horaria única: `America/La_Paz` (UTC-4). Persistencia `TIMESTAMPTZ`; intercambiar ISO 8601 con zona/offset, mostrar fecha y hora de La Paz. No depender del timezone del navegador. Usar reloj de BD/servidor para decisiones; las RPC usan `statement_timestamp()` como instante único de la operación, el Cron usa `clock_timestamp()` tras adquirir el bloqueo. Pruebas con tiempo fijo para reglas puras.
- Toda cita dura exactamente 1 hora, inicio en hora exacta, fin = inicio + 60 minutos. El usuario no elige duración. Agendar con diferencia >= 24 horas, sin máximo definido.
- Citas activas: pendiente y confirmada. Impedir solapamientos de un mismo psicólogo incluso con solicitudes concurrentes; validación de UI no basta. Restricción de exclusión/estrategia transaccional en BD y RPC atómica. Usar intervalos [inicio, fin) para permitir horas adyacentes.
- Alta por paciente propio o admin en nombre de paciente. Identidad y autor derivados de sesión; comprobar psicólogo activo, bloque correcto y tarifa válida. Crear cita y su único pago pendiente en una transacción. No enviar costo, estado, monto o creador como valores confiables elegidos por el cliente.
- No modificar/eliminar disponibilidad si contiene citas activas. Resolver primero las citas dentro de las reglas de plazos; si no es posible, mantener bloqueo. Evitar inconsistencias al deshabilitar bloques.

### Máquina de estados de cita

| Origen | Acción | Destino | Condición |
|---|---|---|---|
| — | Agendar | pendiente | Inicio >= ahora + 24 h |
| pendiente | Confirmar asistencia | confirmada | Titular/admin; faltan >= 2 h |
| pendiente | Reprogramar | pendiente | Titular/admin; faltan >= 2 h al original y >= 24 h al nuevo |
| pendiente / confirmada | Cancelar manualmente | cancelada | Titular/admin; faltan >= 2 h |
| pendiente | Cancelar automáticamente | cancelada | Faltan < 2 h (incluye vencidas sin confirmar) |
| confirmada | Finalizar automáticamente | realizada | Ahora >= fin |
| cancelada / realizada | — | — | Estados finales |

- No usar `agendado`, `reprogramado`, `cancelado`, `finalizado` como nuevos estados funcionales: son nombres del diseño anterior, se migran explícitamente a pendiente/pendiente/cancelada/realizada respectivamente (revisar datos históricos antes de aplicar). No codificar IDs numéricos de estados; leer catálogo y filtrar por dominio: cita y pago comparten `pendiente`, pero tienen CHECK de IDs admitidos independientes.
- Reprogramar conserva el mismo pago, precio y tarifa; liberar el horario original únicamente al consolidar el nuevo en una transacción. Si falla, conservar la cita anterior intacta. No reprogramar confirmadas.
- Cancelar libera horario sin cambiar pago ni generar devolución. Confirmar asistencia no valida ni requiere pago. Realizada indica fin de la hora de una cita confirmada, no prueba asistencia ni atención clínica.
- CU-25 debe ejecutarse en backend mediante tarea programada confiable e idempotente (Supabase Cron: job `consultorio-estados-citas`, cada minuto), no con temporizadores de una pestaña. Las mutaciones validan plazos aunque el job todavía no haya corrido. Registrar actor sistema y fecha.

## 7. Tarifa, pagos, QR y comprobantes

RN-029–RN-042, RN-057–RN-063, RN-070–RN-075.

- Tarifa única vigente de todo el consultorio, no por psicólogo. BOB, dos decimales, > 0. No inventar monto por defecto. Costo = tarifa vigente × 1 hora. Mostrar antes de registrar. Si no existe tarifa válida, bloquear alta sin crear registros.
- Preservar duración, tarifa aplicada y monto total como snapshot del agendamiento. Cambios de tarifa solo afectan nuevas citas. Evitar cálculos monetarios con errores de coma flotante: valores decimales/centavos; BD `numeric` como autoridad.
- Un único pago por cita y por el total; puede abonarse antes, durante o después. No pagos fraccionados, devoluciones ni creación manual del pago. Cita y pago son independientes.
- Estados: pendiente (inicial), en revisión, realizado. Solo administrador ejecuta pendiente → en revisión, pendiente → realizado, en revisión → realizado. Otras transiciones no aprobadas (PD-04). Verificar abono efectivo antes de marcar realizado; comprobante no acredita por sí solo la recepción. Pago físico/posterior puede validarse manualmente. Registrar actor, fecha y transición.
- QR único vigente: última imagen subida por administrador; conservar todas las anteriores. JPG/PNG, máximo 5 MB. Mostrar monto por separado; QR no codifica monto. Si no existe, mostrar estado vacío con explicación, nunca imagen falsa. El vínculo `qr_pago_id` existente puede conservar procedencia, no implica QR individual ni obliga a mostrar una versión antigua.
- Comprobante: primer envío por titular cuando pendiente; reenvío permitido en revisión; nunca cambiar estado al subir. JPG/PNG/PDF, máximo 5 MB. Preservar todos los archivos y sus relaciones con el pago; `pagos.comprobante` puede ser NULL y funcionar como puntero al último. No permitir reenvíos adicionales en pendiente ni cargas en realizado hasta resolver PD-05. No sobrescribir ni eliminar evidencia previa.
- Usar buckets privados `qr-pagos` y `comprobantes` creados por la migración; comprobar su existencia antes de implementar la carga. Guardar ruta de objeto, no URL firmada que caduca ni base64. Descarga con autorización y URL firmada temporal; Storage RLS obligatorio además del RLS de tablas. Validar tamaño, extensión y MIME en UI y en backend/Storage, no confiar solo en `accept` del input. Verificar contenido real cuando la infraestructura lo permita. Ruta única, sin CI/nombres, con dueño identificable; no permitir sobrescritura.
- La carga de Storage y escritura PostgreSQL no forman una transacción distribuida: diseñar flujo de staging/confirmación, manejo de errores y reconciliación de archivos no vinculados. No declarar éxito hasta que se registre el vínculo correcto; nunca borrar comprobantes históricos confirmados. No permitir asociar evidencia de otro paciente/pago ni manipular ruta para acceder a otro archivo.

## 8. Información clínica, privacidad y auditoría

RN-006–RN-008, RN-043–RN-052.

- Psicólogo accede a historial únicamente cuando exista relación profesional autorizada. No asumir acceso global ni que una cita cancelada concede acceso permanente. PD-01 debe resolverse antes de habilitar acceso clínico definitivo.
- Un historial por paciente; sesión relacionada con cita, paciente, psicólogo e historial coherentes. Diagnósticos e indicaciones pertenecen a sesión. No mostrar observaciones privadas, antecedentes ni diagnósticos crudos al paciente: el documento vigente solo autoriza resumen clínico. PD-02 determina publicación, contenido y retirada; `publicado=true` existente no define por sí solo toda la autorización.
- Administrador nunca recibe contenido clínico privado, tampoco vía joins, vistas, RPC, mensajes de error, cache o auditoría. Psicólogo no recibe acceso clínico de terceros por cambiar IDs en una petición.
- Auditoría mediante triggers/RPC en servidor, no por logs editables de cliente. Guardar tabla, operación, registro, actor, fecha y transición administrativa cuando corresponda. No almacenar textos clínicos, credenciales ni rutas privadas en `anterior`/`nuevo` accesibles por admin. Revisar posibilidad de registrar solo metadatos o campos permitidos.
- La migración registra operaciones con o sin `auth.uid()`: `actor_tipo=usuario`, `sistema` para Cron o `sistema_o_operador` si no existe identidad atribuible; `usuario_aplicacion` nullable. No falsear autoría. Las transiciones se leen con `estado_anterior` y `estado_nuevo`; los snapshots históricos crudos no se exponen. Auditar cambios de tarifa, QR, comprobantes, confirmación y estado de pago.

## 9. Contrato del backend suministrado (migración única)

El archivo `backend_supabase.sql` actualiza una BD existente con las 14 tablas originales y crea las dos de archivos si faltan. Guardarlo en `supabase/migrations/20261204_backend_supabase.sql`. Ejecutar únicamente tras respaldo y revisión en un proyecto de pruebas. No ejecutar las políticas antiguas después. Usar los nombres siguientes; no inventar funciones ni asumir que se aplicaron. Las PK son enteras salvo UUID de Auth.

### 9.1 Esquema de Data API

| Tabla | Columnas relevantes |
|---|---|
| roles | id, nombre |
| usuarios | id, auth_user_id, rol_id, nombres, apellidos, ci, telefono, activo, creado_en |
| pacientes | id, usuario_id (único), fecha_nacimiento, direccion |
| psicologos | id, usuario_id (único), numero_licencia, especialidad |
| disponibilidades | id, psicologo_id, inicio, fin, habilitada |
| estados | id, estado; catálogo histórico compartido con CHECK por dominio |
| citas | id, paciente_id, disponibilidad_id, psicologo_id, inicio, fin, estado, costo, moneda, creado_por, motivo_cancelacion, creado_en, actualizado_en |
| pagos | id, cita_id (único), monto, metodo (nullable), referencia, comprobante_uri (legado, no escribir), estado, registrado_por, validado_por, registrado_en, validado_en, comprobante (nullable FK al último), qr_pago_id (legado, no usar para elegir QR), duracion_minutos, tarifa_aplicada |
| historiales_clinicos | id, paciente_id (único), creado_por (psicologo_id), antecedentes, creado_en |
| sesiones | id, historial_id, paciente_id, psicologo_id, cita_id (único), observaciones_privadas, creado_en |
| diagnosticos | id, sesion_id, codigo, descripcion |
| indicaciones | id, sesion_id, descripcion |
| resumenes_clinicos | id, sesion_id (único), contenido, publicado, actualizado_en |
| auditoria | id, tabla, registro_id, operacion, usuario_aplicacion (nullable), usuario_bd, fecha, actor_tipo, estado_anterior, estado_nuevo; anterior/nuevo restringidos |
| qr_pagos | id, nombre, imagen_uri (ruta Storage), descripcion, activo, creado_por, creado_en |
| comprobantes | id, archivo_uri (ruta Storage), subido_por, creado_en, pago_id (nuevo FK; nullable solo para legados sin vínculo) |
| tarifas | id (siempre 1), monto, actualizado_por, actualizado_en |

`rls_privado` contiene helpers, lógica interna, `relaciones_clinicas` y `resumenes_autorizados`. Nunca exponer ese esquema ni consultarlo desde frontend. Las listas de autorizaciones son privadas y vacías por defecto. No dar por vigente un resumen previo solo porque `publicado=true`.

### 9.2 RPC públicas de Supabase (nombres y parámetros exactos)

Llamar con `supabase.rpc('nombre', { p_parametro: valor })` usando la sesión del actor. Todos los parámetros fecha/hora son ISO 8601 con offset. IDs enteros; montos numéricos. Las funciones rechazan actores no autorizados. No insertar/actualizar directamente tablas administrativas, de agenda, pago, QR o comprobantes; sus cambios pasan exclusivamente por RPC.

| RPC | Argumentos (PostgREST) | Resultado / actor |
|---|---|---|
| `mi_contexto` | sin argumentos | JSON `{usuario_id, rol, paciente_id, psicologo_id}`; sesión activa, valores null si no hay perfil activo |
| `directorio_psicologos` | sin argumentos | filas `{id,nombres,apellidos,especialidad}` de activos; los tres roles |
| `agenda_psicologo` | `p_desde`, `p_hasta` | filas `{cita_id,paciente_id,nombres,apellidos,inicio,fin,estado}`; solo psicólogo, sin importes |
| `horarios_disponibles` | `p_psicologo_id`, `p_desde`, `p_hasta` | filas `{disponibilidad_id,inicio,fin}`; todos, horarios agendables >=24h; máximo 90 días por consulta |
| `configurar_tarifa` | `p_monto` | fila tarifas; admin |
| `guardar_disponibilidad` | `p_psicologo_id`, `p_inicio`, `p_fin`, `p_habilitada` (default true), `p_id` (default null para crear) | fila disponibilidad; admin |
| `agendar_cita` | `p_paciente_id`, `p_disponibilidad_id`, `p_inicio`, `p_tarifa_esperada` | JSON `{cita,pago}`; titular/admin; si cambia el precio exigir nueva confirmación |
| `confirmar_cita` | `p_cita_id` | fila cita; titular/admin |
| `cancelar_cita` | `p_cita_id`, `p_motivo` (opcional) | fila cita; titular/admin |
| `reprogramar_cita` | `p_cita_id`, `p_disponibilidad_id`, `p_inicio` | fila cita; titular/admin; mismo psicólogo y precio |
| `gestionar_pago` | `p_pago_id`, `p_estado` (`en revisión`/`realizado`), `p_metodo` (opcional; `qr`/`efectivo`, requerido para realizado si no hay medio válido previo), `p_referencia` (opcional) | fila pago; admin |
| `registrar_qr` | `p_archivo_uri`, `p_nombre` (opcional), `p_descripcion` (opcional) | fila QR; admin; previamente subir objeto a Storage |
| `adjuntar_comprobante` | `p_pago_id`, `p_archivo_uri` | fila comprobante; paciente titular; previamente subir objeto |

Ejemplo de acción de reserva (adaptar al cliente por petición del framework, no copiar secretos):

```ts
const { data, error } = await supabase.rpc('agendar_cita', {
  p_paciente_id: pacienteId,
  p_disponibilidad_id: slot.disponibilidad_id,
  p_inicio: slot.inicio,
  p_tarifa_esperada: tarifaMostrada,
});
if (error) throw mapSupabaseError(error);
// data.cita y data.pago existen en la misma transacción confirmada.
```

`mapSupabaseError` es una utilidad a implementar, no una API suministrada. Generar tipos de BD reales y verificar el retorno exacto del SDK. Las RPC son SECURITY DEFINER con validación interna y EXECUTE explícito, no un permiso general para eludir RLS. Las operaciones cron/privadas no tienen permiso EXECUTE de cliente.

### 9.3 Operaciones directas autorizadas y consultas

- Todos: leer `roles`, `estados` y `mi_contexto` según RLS. Para el nombre de profesional, usar `directorio_psicologos` en vez de abrir `usuarios` a pacientes.
- Paciente: leer citas y pagos propios; admin todos. Psicólogo usa `agenda_psicologo`, no `citas`/`pagos` directos. Consultar bloques `disponibilidades` solo según RLS; los huecos reales se obtienen por RPC.
- Tarifa: SELECT `tarifas` (id=1) para paciente/admin; cero filas = falta configuración, no un costo cero. QR: SELECT `qr_pagos` devuelve última versión al paciente; admin ve historial. Comprobantes: SELECT por `pago_id` propio/admin; el puntero `pagos.comprobante` es el último, no el historial completo.
- `usuarios` UPDATE exclusivamente `nombres,apellidos,ci,telefono` (propio y admin sobre pacientes). `pacientes` UPDATE `fecha_nacimiento,direccion` (propio/admin). `psicologos` UPDATE `especialidad` propia. No mutar `id`, `rol_id`, `auth_user_id`, `activo`, licencia ni dueño. `activo` se gestiona solo tras PD-03.
- Clínica: historial INSERT `paciente_id,creado_por,antecedentes`; UPDATE `antecedentes`. Sesiones INSERT `historial_id,paciente_id,psicologo_id,cita_id,observaciones_privadas`; UPDATE `observaciones_privadas`. Diagnósticos INSERT `sesion_id,codigo,descripcion`; UPDATE `codigo,descripcion`. Indicaciones INSERT `sesion_id,descripcion`; UPDATE `descripcion`. Resumen INSERT `sesion_id,contenido`; UPDATE `contenido` solo no publicado. RLS exige relación explícita autorizada y sesión propia; crear sesión únicamente vinculada a cita realizada, decisión conservadora provisional. No se puede publicar desde API. Paciente solo lee resumen publicado y autorizado, no diagnósticos/indicaciones crudos. Admin sin acceso clínico.
- Auditoría administrativa: seleccionar explícitamente `id,tabla,registro_id,operacion,usuario_aplicacion,usuario_bd,fecha,actor_tipo,estado_anterior,estado_nuevo`; no `select('*')`, porque los snapshots crudos no tienen permiso de lectura y las filas clínicas están excluidas.
- No DELETE directo, no INSERT manual de pagos y no UPDATE de estados/costo desde frontend. No usar `upsert` para simular RPC.

### 9.4 Archivos: contrato de Storage y UI

1. Validar tamaño (>0, <= 5 MiB = 5 242 880 bytes), extensión y MIME. QR: JPG/JPEG/PNG; comprobante: JPG/JPEG/PNG/PDF.
2. Crear ruta `authUserId/crypto.randomUUID().ext` con extensión válida. `authUserId` es UUID de Auth, no ID de `usuarios`. Sin CI/nombres.
3. Subir con `supabase.storage.from(bucket).upload(path, file, { upsert: false, contentType: file.type })`, bucket `qr-pagos` (admin) o `comprobantes` (paciente).
4. Solo si Storage confirma la subida, ejecutar `registrar_qr({p_archivo_uri:path,...})` o `adjuntar_comprobante({p_pago_id,p_archivo_uri:path})`. El backend comprueba que el objeto exista, pertenezca al usuario y cumpla metadatos/tamaño/extensión; no analiza bytes ni malware. Si la RPC falla, no declarar éxito ni sobrescribir; guardar únicamente el path para reintentar vincular si la sesión continúa. Limpieza de huérfanos solo por operador, nunca borrar evidencia histórica.
5. Descargar/mostrar con `createSignedUrl(path, 60)` usando sesión y RLS. No guardar URLs firmadas en BD, logs o almacenamiento local. No compartir URLs ni emplear `getPublicUrl`.
6. No subir un segundo comprobante si el pago sigue pendiente; permitir reenvío en revisión, nunca realizado hasta PD-05. El último QR se muestra siempre, no el histórico relacionado al pago.

### 9.5 Auth, alta administrativa y configuración inicial

- Registro paciente: `supabase.auth.signUp({email,password,options:{data:{nombres,apellidos,ci,telefono,fecha_nacimiento,direccion}}})`; `fecha_nacimiento` YYYY-MM-DD obligatoria. El trigger crea usuario y paciente; no repetir INSERT. Nunca enviar `rol_id`/`consultorio_rol` en metadata de usuario.
- Alta por admin: desplegar `supabase/functions/crear-paciente/index.ts` (archivo entregado como `crear-paciente.ts`). Invocar `supabase.functions.invoke('crear-paciente',{body:{email,nombres,apellidos,fecha_nacimiento,ci,telefono,direccion}})` desde sesión admin. La función verifica JWT y `mi_contexto`, invita al paciente y usa Auth Admin únicamente para este fin. No enviar contraseña del paciente ni rol en esta acción. Manejar correo de invitación, redirect y establecimiento de contraseña con flujo Auth soportado por el framework.
- Configurar secretos de Edge `CONSULTORIO_ALLOWED_ORIGINS` (orígenes exactos separados por coma) y `CONSULTORIO_INVITE_REDIRECT` (URL de la pantalla de finalización de invitación). Configurar esa URL en Auth redirect allowlist y SMTP/correo. No copiar service_role a `VITE_*`.
- Si faltan cuentas profesionales iniciales, operador de confianza debe crearlas mediante Auth Admin API exclusivamente en entorno seguro. `app_metadata:{consultorio_rol:'administrador'}` o `'psicologo'`, `user_metadata:{nombres,apellidos,...}` y `numero_licencia` para psicólogo. Gestionar entrega segura de acceso/confirmación con Auth. El trigger solo usa `app_metadata` confiable al crear; nunca actualizar ese atributo para cambiar el rol de una cuenta existente (el rol persistido vive en `usuarios`).
- Admin configura la tarifa real mediante `configurar_tarifa` y registra el QR; no hay tarifa inicial inventada ni imagen falsa. Las cuentas de Auth deben existir y estar vinculadas con el perfil correcto. El frontend no fabrica cuentas de servicio.

### 9.6 Salvaguardas y pendientes operativos de la migración

- El SQL se ejecuta dentro de una transacción; preflight aborta si encuentra fechas antiguas sin día, estados ambiguos, montos inconsistentes, comprobantes legados no migrados o archivos históricos fuera de los buckets esperados. Revisión explícita del mapeo de estados viejos y recuperación de citas sin pago (se genera pago pendiente usando costo histórico). No reinterpretar o eliminar datos para hacer que pase el SQL.
- El índice único de psicólogo/hora para estados activos, bloqueo transaccional de agenda y constraint triggers diferidos protegen concurrencia y asociación cita/pago. El job Cron corre cada minuto; puede haber retraso de hasta un ciclo en reflejar estados, pero las RPC verifican plazos sin depender de la UI. No interpretar realizada como asistencia confirmada clínicamente.
- Límite técnico de 90 días por consulta (no máximo para agendar; paginar ventanas sucesivas). Reprogramar mismo profesional; no reasignar sin aprobación. Métodos `qr`/`efectivo` y exigencia de cita realizada para nueva sesión son decisiones conservadoras de implementación, no requisitos adicionales confirmados. Verificar con responsable del proyecto si requieren ajuste.
- PD-01/02: sin relación ni autorización por defecto; no exponer gestión de las listas privadas a los tres roles. Solo operador de confianza tras aprobación. PD-03: no habilitar desactivar/reactivar; los usuarios que ya estén inactivos quedan bloqueados por `mi_contexto`/RLS. PD-04/05: denegar cambios/cargas no definidos.
- Verificar en Supabase real: extensiones Cron, nombres/columnas/FK de esquema, políticas ajenas, vistas o RPC previas no informadas, Storage, roles existentes, JWTs reales, publicación y correo. Migración preparada pero no ejecutada contra el proyecto. No declarar ausencia de incompatibilidades hasta aprobar pruebas.

## 10. Validación y experiencia de usuario

- Formularios con etiquetas, ayuda, errores por campo, foco en primer error, navegación por teclado y estados de carga/éxito/error/vacío. Evitar doble envío; bloquear acción mientras está pendiente. No mostrar éxito optimista en reservas, pagos o cambios clínicos críticos.
- Validar campos obligatorios según contrato; trim de nombres/apellidos, longitudes reales, email válido, fecha de nacimiento no futura, CI único cuando informado. No inventar edad mínima, regex rígida de CI, obligatoriedad adicional de teléfono/dirección ni política de contraseña distinta de Auth. Nunca truncar silenciosamente.
- Validar IDs, existencia, dueño, rol, estado y relaciones en servidor/BD. Fechas válidas y timezone explícito. Para cita, 24 h/2 h inclusivas y 60 minutos exactos; para tarifa, número positivo con máximo dos decimales y rango compatible con BD.
- Interfaz en español, formato es-BO, moneda Bs y fechas/hora de La Paz. No usar colores como única señal de estado; etiquetas textuales, contraste suficiente, controles accesibles, responsive móvil/escritorio.
- Mostrar acciones solo si el usuario puede ejecutarlas, indicando motivo si están bloqueadas por plazo, estado, tarifa o permisos. Confirmación de diálogo para cancelar, cambiar estado de pago o desactivar paciente. No confundir «Registrar cita» con «Confirmar asistencia».
- Traducir errores de disponibilidad en conflicto entendible; actualizar horarios al fallar reserva y preservar formulario razonablemente. Mostrar fallos de conexión y reintento seguro; no duplicar citas por reintentos.
- Diseño reutilizable: usar tokens/estilos existentes, componentes atómicos, evitar duplicar botones/inputs y dependencias visuales innecesarias. No inventar identidad visual definitiva; usar convenciones presentes.

## 11. Casos de uso y módulos responsables

| CU | Acción | Actor | Feature |
|---|---|---|---|
| CU-01 | Crear cuenta | Paciente/admin | auth, pacientes |
| CU-02 | Iniciar sesión | Todos | auth |
| CU-03 | Agendar cita | Paciente/admin | citas |
| CU-04 | Consultar historial de citas | Todos según alcance | citas |
| CU-05 | Reprogramar cita | Paciente/admin | citas |
| CU-06 | Cancelar cita | Paciente/admin | citas |
| CU-07 | Reportes | Fuera de alcance | No implementar |
| CU-08 | Gestionar pacientes | Admin | pacientes |
| CU-09 | Consultar fechas y horas disponibles | Todos | disponibilidades |
| CU-10 | Consultar información de pacientes | Psicólogo | pacientes |
| CU-11 | Confirmar asistencia | Paciente/admin | citas |
| CU-12 | Editar disponibilidad | Admin | disponibilidades |
| CU-13 | Verificar evidencia y gestionar estado de pago | Admin | pagos, comprobantes |
| CU-14 | Crear pago automático | Sistema | backend, pagos |
| CU-15 | Consultar resumen clínico autorizado | Paciente | resumenes-clinicos |
| CU-16 | Crear historial clínico | Psicólogo | historiales-clinicos |
| CU-17 | Consultar historial clínico | Psicólogo | historiales-clinicos |
| CU-18 | Actualizar historial clínico | Psicólogo | historiales-clinicos |
| CU-19 | Consultar tarifa | Admin | tarifas |
| CU-20 | Editar tarifa | Admin | tarifas |
| CU-21 | Calcular monto de cita | Sistema | backend, tarifas, citas |
| CU-22 | Consultar QR e instrucciones | Paciente | pagos, qr-pagos |
| CU-23 | Enviar comprobante | Paciente | comprobantes |
| CU-24 | Subir/actualizar QR | Admin | qr-pagos |
| CU-25 | Actualizar estados por tiempo | Sistema | backend, citas |

CU-03 incluye CU-09, CU-21, CU-14; CU-05 y CU-12 incluyen CU-09. CU-05, CU-06 y CU-11 extienden CU-04. CU-23 extiende CU-22. CU-18 extiende CU-17. Ver documento original para trazabilidad RN exacta.

## 12. Historias de usuario derivadas y criterios de aceptación

Estas historias son una descomposición propuesta del documento de RN/CU, no requisitos nuevos aprobados.

| ID | Como... quiero... para... | Aceptación mínima |
|---|---|---|
| HU-01 | Paciente, registrarme para acceder a mi cuenta | Auth y perfil asociados; rol paciente fijo; errores claros; sin duplicados |
| HU-02 | Usuario, iniciar sesión para acceder a mis funciones | Rol verificado, acceso limitado, sesión expirada gestionada |
| HU-03 | Paciente, consultar horarios y costo para elegir cita | Horas libres válidas, precio BOB, sin exponer datos ajenos |
| HU-04 | Paciente/admin, agendar para reservar atención | >=24 h, 1 h, cita + pago atómicos, conflicto no duplica |
| HU-05 | Paciente/admin, confirmar asistencia | Pendiente y >=2 h; pago intacto |
| HU-06 | Paciente/admin, reprogramar para cambiar horario | Pendiente; plazos válidos; mismo precio y pago; rollback si falla |
| HU-07 | Paciente/admin, cancelar para liberar horario | Pendiente/confirmada, >=2 h, sin devolución |
| HU-08 | Usuario autorizado, consultar citas para conocer agenda | Alcance por rol y estados actuales |
| HU-09 | Admin, gestionar pacientes para mantener registros | Invitación/edición administrativa; no datos clínicos; desactivación bloqueada por PD-03 |
| HU-10 | Admin, editar disponibilidad para organizar horarios | Bloqueo con citas activas, validación de hora exacta |
| HU-11 | Admin, cambiar tarifa para futuras reservas | >0, dos decimales; precio anterior inmutable |
| HU-12 | Paciente, consultar QR y monto para pagar | Último QR válido; monto propio; estado vacío si no existe |
| HU-13 | Paciente, enviar evidencia para acreditar abono | Propiedad y archivo válidos; estado intacto; historial conservado |
| HU-14 | Admin, revisar pago para verificar recepción | Transiciones permitidas, actor/fecha; no cambia cita |
| HU-15 | Admin, subir nuevo QR para actualizar instrucciones | JPG/PNG <=5 MB; versión anterior conservada |
| HU-16 | Psicólogo, consultar y actualizar historial para seguimiento | Relación autorizada; consistencia y trazabilidad (PD-01) |
| HU-17 | Paciente, leer resumen para conocer información habilitada | Solo resumen autorizado (PD-02); sin datos privados |
| HU-18 | Sistema, actualizar estados para mantener agenda correcta | Cancelar pendiente <2 h; realizada al fin; idempotencia y pagos intactos |

## 13. Decisiones pendientes (no inventar solución funcional)

- **PD-01:** establecimiento/retiro de relación psicólogo-paciente y acceso histórico.
- **PD-02:** responsable, contenido, actualización y retirada de autorización del resumen.
- **PD-03:** efectos de desactivación/reactivación en sesión, nuevas citas, existentes y pagos.
- **PD-04:** correcciones de pagos realizados o devolución de en revisión a pendiente.
- **PD-05:** comprobantes adicionales en pendiente y realizado.

Ante estas decisiones, aplicar mínimo privilegio y dejar bloqueadas las acciones no definidas; no presentar esta restricción provisional como decisión de negocio aprobada. Puede desarrollarse estructura, contratos propuestos y pruebas independientes, pero no habilitar acceso sensible basándose en supuestos.

## 14. Pruebas y definición de terminado

Priorizar pruebas unitarias de reglas puras, integración de Data API/RPC/RLS con sesiones de roles reales de prueba, y pruebas end-to-end si el proyecto tiene infraestructura. No validar RLS únicamente desde SQL Editor privilegiado.

Casos mínimos:

- Límites exactos 24 h y 2 h: justo antes, exactamente, justo después. Zona La Paz y navegador con timezone distinto; horarios adyacentes y duración inválida.
- Dos solicitudes simultáneas para mismo horario: solo una reserva válida; fallo de creación del pago revierte cita; reprogramación fallida conserva original; cita cancelada libera hueco.
- Confirmar sin pago; pagar sin confirmar; cancelación automática con pago realizado; finalización sin afirmar asistencia; ejecución repetida del job sin duplicar cambios.
- Cambio de tarifa no altera precio existente ni reprogramado; tarifa inválida bloquea alta; pago único.
- Archivos válidos, excedidos, MIME inválido, rutas de otros usuarios; comprobante sin cambiar estado; reenvío en revisión conserva anteriores; QR último y ausencia de QR.
- Matriz de autorización positiva y negativa: paciente A no lee/escribe B; no cambia rol, costo, identidad o estado arbitrario; psicólogo sin mutación administrativa de citas/pagos; admin sin contenido clínico incluso por auditoría; anon y sesiones vencidas denegados.
- Estados finales y transiciones inválidas; cambio de disponibilidad bloqueado; no exposición de secretos ni datos clínicos en respuestas/HTML/cache/logs.

Una tarea está terminada cuando respeta RN/CU, contratos reales, límites RSC, validación servidor/BD, accesibilidad básica, manejo de errores, pruebas relevantes y build/typecheck disponibles. No dejar mocks como sustitutos de operaciones reales ni afirmar que una feature funciona si depende de un backend pendiente. Informar pruebas omitidas y motivo.

## 15. Orden recomendado de implementación

1. Revisar repositorio y soporte RSC, respaldar BD y aplicar la migración en entorno de pruebas; verificar RLS/Storage/Cron con sesiones de los tres roles y regenerar tipos.
2. Sistema de diseño, layout, sesión, navegación por rol, registro paciente y pantalla de invitación; desplegar Edge Function de alta administrativa.
3. Directorio de psicólogos, disponibilidad y tarifa; consultas seguras y estados vacíos.
4. Agenda y citas mediante operaciones atómicas, transiciones, plazos y actualización automática.
5. Pago asociado, QR, Storage, comprobantes y verificación administrativa.
6. Gestión administrativa de pacientes y clínica/resúmenes autorizados; mantener operaciones PD-01–PD-03 bloqueadas hasta aprobarlas.
7. Pruebas cruzadas, auditoría, accesibilidad, revisión de seguridad y rendimiento.

Priorizar una funcionalidad vertical completa sobre muchas pantallas desconectadas. Los nombres RPC de §9 están definidos en el SQL entregado; no renombrarlos ni inventar equivalentes. Rutas, librerías de UI y mecanismo RSC/caché dependen del repositorio real.
