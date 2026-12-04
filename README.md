<div align="center">

<img src="https://img.shields.io/badge/Consultorio-Atenci%C3%B3n%20psicol%C3%B3gica-173F3B?style=for-the-badge&labelColor=116B61" alt="Consultorio · Atención psicológica" />

# Gestión de citas y atención psicológica

**Un portal seguro para organizar la atención, proteger la información clínica y acompañar a cada persona.**

<p>
  <img alt="React" src="https://img.shields.io/badge/React-19.3-61DAFB?style=flat-square&logo=react&logoColor=173F3B" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8.4-646CFF?style=flat-square&logo=vite&logoColor=white" />
  <img alt="RSC" src="https://img.shields.io/badge/React%20Server%20Components-173F3B?style=flat-square&logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=173F3B" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white" />
  <img alt="Node" src="https://img.shields.io/badge/Node-22.12%20%E2%80%93%2024-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white" />
</p>

<p>
  <img alt="Estado" src="https://img.shields.io/badge/Estado-en%20desarrollo-D97706?style=flat-square" />
  <img alt="Privacidad" src="https://img.shields.io/badge/Privacidad%20cl%C3%ADnica-primero-116B61?style=flat-square" />
  <img alt="Zona horaria" src="https://img.shields.io/badge/Zona%20horaria-America%2FLa__Paz-168276?style=flat-square" />
</p>

[Lo que resuelve](#lo-que-resuelve) · [Stack](#stack) · [Arquitectura](#arquitectura) · [Roles](#roles-y-permisos) · [Flujo](#flujo-de-una-cita) · [Módulos](#módulos) · [Datos](#modelo-de-datos) ·
[Seguridad](#seguridad-y-privacidad) · [Diseño](#sistema-de-diseño) · [Puesta en marcha](#puesta-en-marcha) · [Despliegue](#despliegue) · [Calidad](#calidad-y-pruebas) · [Decisiones pendientes](#decisiones-pendientes)

</div>

---

> [!IMPORTANT]
> **Este repositorio contiene el frontend y el contrato backend, no una instalación automática.**
> La migración `supabase/migrations/20261204000000_backend_supabase.sql` está preparada para un proyecto Supabase existente y debe revisarse, respaldarse y probarse antes de ejecutarse. No se debe asumir que el esquema, las políticas RLS, los buckets o el Cron ya están desplegados. El esquema real es la autoridad técnica.

## Lo que resuelve

Consultorio es una aplicación web para la gestión de un consultorio psicológico. Ordena la agenda, el pago asociado a cada cita y el acceso autorizado a la información clínica, sin convertir la interfaz en un sistema de diagnóstico ni en una herramienta de facturación.

| Área | Qué aporta |
|---|---|
| **Cuentas y roles** | Registro de pacientes, inicio de sesión, invitación administrativa y resolución del rol real mediante `mi_contexto`. |
| **Agenda** | Directorio de psicólogos, bloques de disponibilidad y horarios agendables de 60 minutos en `America/La_Paz`. |
| **Citas** | Agendamiento con al menos 24 horas de anticipación, confirmación, reprogramación y cancelación con plazos de 2 horas. |
| **Pagos** | Un único pago por cita, tarifa vigente, QR del consultorio y comprobantes privados. |
| **Clínica** | Historiales para psicólogos con relación autorizada y resumen clínico únicamente para el paciente autorizado. |
| **Automatización** | Cancelación de citas pendientes con menos de 2 horas y finalización de citas confirmadas al cumplirse su hora, mediante `pg_cron`. |
| **Seguridad** | RLS, RPC transaccionales, Storage privado, URLs firmadas temporales y auditoría en servidor. |

> [!NOTE]
> **Fuera de alcance:** reportes administrativos (CU-07), diagnóstico automático, facturación, reembolsos, devoluciones y publicación clínica no autorizada. Las decisiones PD-01 a PD-05 permanecen bloqueadas con mínimo privilegio hasta que el responsable del proyecto las defina.

## Stack

| Capa | Tecnología | Nota |
|---|---|---|
| Interfaz | React 19.3.1 + React DOM 19.3.1 | Componentes de cliente para el portal interactivo. |
| Framework | Vite 8.4.1 + `@vitejs/plugin-rsc` 0.5.41 | Entornos separados `rsc`, `ssr` y `client`. |
| React | `@vitejs/plugin-react` 6.3.1 | HMR y transformación de componentes cliente. |
| Streaming | `rsc-html-stream` 0.0.8 | Inyección y recuperación del payload RSC en HTML. |
| Lenguaje | TypeScript / TSX | `tsconfig.json` con `noEmit`, `noUnusedLocals`, `noUnusedParameters` y `verbatimModuleSyntax`. |
| Datos | `@supabase/supabase-js` 2.120.0 | Auth, Data API, RPC y Storage con la sesión del usuario. |
| Backend | Supabase | PostgreSQL, PostgREST, Auth, Storage, Edge Functions y `pg_cron`. |
| Estilos | CSS propio | Variables de diseño, Manrope y componentes accesibles sin librería visual externa. |
| Runtime | Node `>=22.12.0 <25` | `.node-version` fija `24.22.1`. |
| CLI | `supabase` 3.5.0 | Dependencia de desarrollo para migraciones y funciones. |

No se usa Next.js, Express, un ORM ni un backend paralelo. La migración SQL y las funciones RPC son el contrato de persistencia.

## Arquitectura

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#E5F3EF', 'primaryTextColor': '#173F3B', 'primaryBorderColor': '#116B61', 'lineColor': '#168276', 'secondaryColor': '#F5F8F7', 'tertiaryColor': '#FFFFFF', 'fontFamily': 'Manrope, sans-serif'}}}%%
flowchart TB
  subgraph Browser["Navegador"]
    UI["React 19<br/>PortalApp · use client"]
    SB["Supabase JS<br/>sesión · Data API · Storage"]
  end

  subgraph Vite["Servidor Vite / Node"]
    RSC["entry.rsc.tsx<br/>RSC + server functions"]
    SSR["entry.ssr.tsx<br/>HTML streaming"]
  end

  subgraph Supabase["Supabase"]
    AUTH["Auth<br/>correo y contraseña"]
    API["Data API + RPC<br/>PostgREST"]
    DB[("PostgreSQL<br/>RLS · constraints · triggers")]
    ST["Storage privado<br/>qr-pagos · comprobantes"]
    CRON["pg_cron<br/>estados de citas"]
    EF["Edge Function<br/>crear-paciente"]
  end

  UI --> RSC --> SSR --> UI
  UI <--> SB
  SB --> AUTH
  SB --> API
  API --> DB
  SB --> ST
  CRON --> DB
  EF --> AUTH
  EF --> DB
```

**Cómo funciona, en una lectura rápida:**

1. **Render inicial.** `src/root.tsx` es un Server Component que devuelve el documento HTML. Vite construye tres entornos: `rsc` serializa el árbol React, `ssr` lo convierte en HTML y `client` hidrata el navegador.
2. **Frontera interactiva.** `PortalApp` es un componente `'use client'`. Ahí viven la sesión, la navegación por rol y los paneles. El portal no simula Server Actions para operaciones de negocio: usa la sesión del navegador contra Supabase.
3. **Identidad.** `verifySession` comprueba `auth.getUser()` y llama a `mi_contexto`. El rol, el `paciente_id` y el `psicologo_id` se resuelven con Auth y la RPC; nunca se aceptan desde un formulario.
4. **Operaciones.** El patrón de las features separa `queries.ts` (lecturas), `actions.ts` (mutaciones), `validation.ts` (reglas puras) y `types.ts` (contratos) cuando el módulo lo necesita. Las respuestas se validan antes de llegar a la UI.
5. **Autorización real.** RLS, GRANT, constraints, triggers y RPC son la barrera. Ocultar un botón es UX, no autorización.
6. **Tiempo y archivos.** Las fechas se interpretan y muestran en `America/La_Paz`; los archivos se suben a buckets privados y se vinculan mediante RPC tras validar ruta, tamaño y MIME en cliente y servidor. La firma de bytes se comprueba en el cliente antes de subir.

> **Nota de diseño:** el cascarón RSC/SSR es real, pero el portal es una frontera cliente amplia. Esa decisión permite usar Supabase Auth en el navegador y mantiene la autorización en RLS/RPC. No se trasladan datos clínicos a props de servidor ni se comparte caché entre sesiones.

## Roles y permisos

| Capacidad | Paciente | Psicólogo | Administrador |
|---|:---:|:---:|:---:|
| Registrarse o iniciar sesión | ✅ autorregistro | ✅ cuenta creada por operador | ✅ cuenta creada por operador |
| Consultar el directorio profesional | ✅ | ✅ | ✅ |
| Consultar horarios disponibles | ✅ | ✅ | ✅ |
| Modificar disponibilidad | — | — | ✅ |
| Agendar cita | ✅ para sí mismo | — | ✅ en nombre de un paciente |
| Confirmar, reprogramar o cancelar | ✅ propias, con plazos | — | ✅ según agenda y plazos |
| Consultar citas | ✅ propias | ✅ agenda autorizada | ✅ todas |
| Consultar pagos | ✅ propios | — | ✅ todos |
| Enviar comprobante | ✅ titular | — | — |
| Cambiar estado del pago | — | — | ✅ |
| Consultar tarifa | ✅ | — | ✅ |
| Editar tarifa | — | — | ✅ |
| Consultar QR vigente | ✅ | — | ✅ historial |
| Registrar un nuevo QR | — | — | ✅ |
| Leer historial clínico | — | ✅ con relación autorizada | — |
| Leer resumen clínico | ✅ si está autorizado | — | — |

La interfaz muestra únicamente las acciones disponibles para el rol, pero la denegación efectiva ocurre en PostgreSQL. Las mutaciones de agenda, pago, tarifa, QR y vinculación de comprobantes pasan exclusivamente por RPC; no se simulan con `insert` o `update` directos desde el cliente. El paciente consulta la tarifa dentro del flujo de agendamiento; el panel de tarifas es administrativo.

## Flujo de una cita

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#E5F3EF', 'primaryTextColor': '#173F3B', 'primaryBorderColor': '#116B61', 'lineColor': '#168276', 'secondaryColor': '#F5F8F7', 'tertiaryColor': '#FFFFFF', 'fontFamily': 'Manrope, sans-serif', 'actorBkg': '#E5F3EF', 'actorBorder': '#116B61', 'actorTextColor': '#173F3B', 'signalColor': '#168276', 'signalTextColor': '#203331', 'noteBkgColor': '#F5F8F7', 'noteBorderColor': '#D7E3E0'}}}%%
sequenceDiagram
  autonumber
  actor P as Paciente
  participant UI as Portal
  participant RPC as Supabase RPC
  participant DB as PostgreSQL

  P->>UI: Elige psicólogo y ventana de fechas
  UI->>RPC: horarios_disponibles(psicólogo, desde, hasta)
  RPC->>DB: Disponibilidad menos citas activas
  RPC-->>UI: Horarios válidos con al menos 24 h
  P->>UI: Selecciona un horario y confirma
  UI->>RPC: agendar_cita(..., tarifa_esperada)
  RPC->>DB: Transacción: valida y crea cita + pago
  RPC-->>UI: { cita, pago }
  Note over UI,DB: Si falla un paso, no se conserva ni la cita ni el pago
```

### Máquina de estados de la cita

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#E5F3EF', 'primaryTextColor': '#173F3B', 'primaryBorderColor': '#116B61', 'lineColor': '#168276', 'secondaryColor': '#F5F8F7', 'tertiaryColor': '#FFFFFF', 'fontFamily': 'Manrope, sans-serif'}}}%%
stateDiagram-v2
  [*] --> pendiente: agendar con 24 h o más
  pendiente --> pendiente: reprogramar (original 2 h, nuevo 24 h)
  pendiente --> confirmada: confirmar con 2 h o más
  pendiente --> cancelada: cancelar con 2 h o más
  confirmada --> cancelada: cancelar con 2 h o más
  pendiente --> cancelada: Cron al quedar menos de 2 h
  confirmada --> realizada: Cron al finalizar la hora
  cancelada --> [*]
  realizada --> [*]
```

- Una cita dura **exactamente 1 hora**, empieza en hora exacta y se agenda con **24 horas o más** de anticipación.
- **Confirmar asistencia** no valida ni exige pago. Es una acción distinta de agendar.
- **Reprogramar** solo aplica a citas pendientes, conserva el mismo pago, la misma tarifa y el mismo monto. El nuevo horario debe cumplir 24 horas y el original 2 horas.
- **Cancelar** libera el horario y no genera devolución. Una cita confirmada no se reprograma.
- Un bloque de disponibilidad con citas pendientes o confirmadas no se edita ni se deshabilita hasta resolverlas dentro de los plazos.
- **Realizada** indica el fin de la hora de una cita confirmada; no prueba asistencia ni atención clínica.
- El Cron `consultorio-estados-citas` se ejecuta cada minuto y puede tardar hasta un ciclo en reflejar el cambio, pero cada RPC vuelve a validar plazos y estados.

### Estados del pago

| Transición | Actor | Regla |
|---|---|---|
| `pendiente` → `en revisión` | Administrador | Revisión de evidencia o coordinación del abono. |
| `pendiente` → `realizado` | Administrador | Requiere verificar la recepción efectiva y registrar el medio. |
| `en revisión` → `realizado` | Administrador | Requiere verificar la recepción efectiva y registrar el medio. |
| Cualquier retroceso | — | No habilitado (PD-04). |

Todo pago nace en `pendiente`. Un comprobante **no cambia el estado del pago**. El pago es único por cita y por el total; no se admiten pagos fraccionados, devoluciones ni creación manual del pago. El QR no codifica el monto: el importe se muestra por separado.

## Módulos

| Feature | Archivos principales | Responsabilidad |
|---|---|---|
| `auth` | `PortalApp.tsx`, `service.ts`, `AuthForm.tsx`, `PasswordResetForm.tsx` | Sesión, registro, recuperación, invitación y layout por rol. |
| `usuarios` | `UsuarioProfilePanel.tsx`, `queries.ts`, `actions.ts` | Perfil propio: nombres, apellidos y teléfono. |
| `pacientes` | `PacientesPanel.tsx`, `queries.ts`, `actions.ts` | Datos administrativos y de contacto, edición propia y alta por invitación. |
| `psicologos` | `PsicologosPanel.tsx`, `queries.ts`, `actions.ts` | Directorio activo y especialidad del psicólogo titular. |
| `disponibilidades` | `DisponibilidadesPanel.tsx`, `queries.ts`, `actions.ts` | Consulta de huecos y bloques; edición solo administrativa. |
| `citas` | `CitasPanel.tsx`, `AgendarCitaForm.tsx`, `actions.ts`, `queries.ts` | Agendamiento, agenda, confirmación, reprogramación y cancelación. |
| `pagos` | `PagosPanel.tsx`, `queries.ts`, `actions.ts` | Consulta de pagos y transiciones administrativas. |
| `tarifas` | `TarifaPanel.tsx`, `queries.ts`, `actions.ts` | Tarifa única del consultorio en BOB. |
| `qr-pagos` | `QrPagosPanel.tsx`, `queries.ts`, `actions.ts` | QR vigente, historial de versiones y carga administrativa. |
| `comprobantes` | `ComprobanteForm.tsx`, `actions.ts`, `validation.ts` | Carga y vinculación de evidencia privada del paciente. |
| `historiales-clinicos` | `HistorialesClinicosPanel.tsx`, `queries.ts` | Lectura de historiales autorizados para psicólogos. |
| `resumenes-clinicos` | `ResumenesClinicosPanel.tsx`, `queries.ts` | Lectura del resumen autorizado para el paciente. |

Los módulos de escritura siguen el mismo patrón: lectura explícita, mutación validada, error traducido y estados de carga, vacío y éxito. No se comparten tokens ni objetos clínicos innecesarios entre fronteras.

## Modelo de datos

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#E5F3EF', 'primaryTextColor': '#173F3B', 'primaryBorderColor': '#116B61', 'lineColor': '#168276', 'secondaryColor': '#F5F8F7', 'tertiaryColor': '#FFFFFF', 'fontFamily': 'Manrope, sans-serif'}}}%%
erDiagram
  ROLES ||--o{ USUARIOS : asigna
  USUARIOS ||--o| PACIENTES : perfil
  USUARIOS ||--o| PSICOLOGOS : perfil
  PSICOLOGOS ||--o{ DISPONIBILIDADES : ofrece
  PSICOLOGOS ||--o{ CITAS : atiende
  PACIENTES ||--o{ CITAS : agenda
  DISPONIBILIDADES ||--o{ CITAS : origina
  CITAS ||--|| PAGOS : genera
  PAGOS ||--o{ COMPROBANTES : evidencia
  PACIENTES ||--o| HISTORIALES_CLINICOS : tiene
  HISTORIALES_CLINICOS ||--o{ SESIONES : contiene
  CITAS ||--o| SESIONES : documenta
  SESIONES ||--o{ DIAGNOSTICOS : registra
  SESIONES ||--o{ INDICACIONES : indica
  SESIONES ||--o| RESUMENES_CLINICOS : resume

  CITAS {
    int id PK
    timestamptz inicio
    timestamptz fin
    numeric costo
    int estado
  }
  PAGOS {
    int id PK
    int cita_id UK
    numeric monto
    int estado
  }
  SESIONES {
    int id PK
    int cita_id UK
    text observaciones_privadas
  }
```

El contrato completo incluye también `estados`, `tarifas`, `qr_pagos`, `auditoria` y el esquema privado `rls_privado`. La migración crea `qr_pagos`, `comprobantes` y `tarifas` si faltan, y configura GRANT, RLS, triggers, índice único parcial, bloqueo transaccional, Storage y el job de Cron.

### RPC públicas

Las RPC son `SECURITY DEFINER`, validan internamente al actor y no son un permiso general para eludir RLS. No se deben renombrar ni invocar con otra firma.

| RPC | Argumentos principales | Actor / resultado |
|---|---|---|
| `mi_contexto` | — | Sesión activa; devuelve `usuario_id`, `rol`, `paciente_id`, `psicologo_id`. |
| `directorio_psicologos` | — | Psicólogos activos visibles para los tres roles. |
| `agenda_psicologo` | `p_desde`, `p_hasta` | Solo psicólogo; agenda sin importes. |
| `horarios_disponibles` | `p_psicologo_id`, `p_desde`, `p_hasta` | Horarios agendables con al menos 24 h; ventana máxima de 90 días. |
| `configurar_tarifa` | `p_monto` | Administrador; tarifa única en BOB, positiva y con máximo dos decimales. |
| `guardar_disponibilidad` | `p_psicologo_id`, `p_inicio`, `p_fin`, `p_habilitada`, `p_id` | Administrador; crea o edita un bloque y rechaza cambios con citas activas. |
| `agendar_cita` | `p_paciente_id`, `p_disponibilidad_id`, `p_inicio`, `p_tarifa_esperada` | Titular o administrador; crea cita y pago en una transacción. |
| `confirmar_cita` | `p_cita_id` | Titular o administrador; confirma asistencia. |
| `cancelar_cita` | `p_cita_id`, `p_motivo` | Titular o administrador; libera el horario. |
| `reprogramar_cita` | `p_cita_id`, `p_disponibilidad_id`, `p_inicio` | Titular o administrador; conserva pago, tarifa y psicólogo. |
| `gestionar_pago` | `p_pago_id`, `p_estado`, `p_metodo`, `p_referencia` | Administrador; transiciones permitidas; `realizado` exige medio verificado. |
| `registrar_qr` | `p_archivo_uri`, `p_nombre`, `p_descripcion` | Administrador; vincula una imagen ya subida y conserva las anteriores. |
| `adjuntar_comprobante` | `p_pago_id`, `p_archivo_uri` | Paciente titular; vincula evidencia ya subida sin cambiar el estado del pago. |

> `registrar_paciente` es una función de trigger sobre `auth.users`, no una RPC invocable por el cliente; su `EXECUTE` está revocado.

### Acceso directo permitido

- `roles` y `estados`: lectura para los tres roles autenticados según RLS.
- `usuarios`: lectura propia, administrativa o por relación clínica visible; actualización limitada a nombres, apellidos, CI y teléfono.
- `pacientes`: lectura propia, administrativa o por relación clínica autorizada; actualización de fecha de nacimiento y dirección.
- `psicologos`: el titular lee y actualiza su especialidad; el administrador lee todos; el directorio se consulta mediante `directorio_psicologos`.
- `disponibilidades`: lectura de bloques habilitados de psicólogos activos; el psicólogo ve los propios. Las mutaciones van por RPC.
- `citas` y `pagos`: el paciente lee los propios y el administrador todos; el psicólogo usa `agenda_psicologo`. Las mutaciones van por RPC.
- `tarifas`, `qr_pagos` y `comprobantes`: lectura según rol; la tarifa y el QR se mutan por RPC y el comprobante se vincula por RPC tras subirlo a Storage.
- Información clínica: lectura restringida por relación autorizada; el paciente solo ve el resumen habilitado.
- `auditoria`: solo metadatos administrativos no clínicos, con columnas explícitas. No se usa `select('*')`.

## Seguridad y privacidad

La seguridad se aplica en capas. Ninguna pantalla, botón o mensaje sustituye una comprobación en base de datos.

| Capa | Control |
|---|---|
| **Interfaz** | Navegación y acciones según rol; mensajes de bloqueo por plazo, estado o permiso. |
| **Sesión** | Supabase Auth; `auth.getUser()` y `mi_contexto` al restaurar la sesión y resolver el rol. |
| **RPC** | Validación de actor, estado, plazos, propiedad y transiciones. |
| **RLS** | Denegación por defecto; políticas por rol y relación; `rls_privado` fuera de la Data API. |
| **Base de datos** | Constraints, índice único parcial, bloqueo transaccional, triggers y transacciones atómicas. |
| **Storage** | Buckets privados, rutas `authUserId/uuid.ext`, `upsert: false`, RLS y URLs firmadas de 60 s. |
| **Auditoría** | Triggers/RPC en servidor; actor, fecha y transición sin textos clínicos crudos. |

- **Nunca** se usa `service_role` en el navegador ni en variables `VITE_*`. La Edge Function lo usa únicamente para invitar pacientes y no acepta roles desde el cliente.
- Los archivos se validan en el cliente por tamaño, extensión, MIME y firma de bytes antes de subirse. El backend comprueba que el objeto exista, pertenezca al usuario y cumpla ruta, tamaño y MIME declarados.
- Si Storage confirma la subida pero falla la RPC de vinculación, no se declara éxito: se conserva la ruta para reintentar y no se sobrescribe evidencia histórica.
- No se guardan datos clínicos en `localStorage`, analytics, logs, props de servidor ni URLs públicas. Los errores de SQL o infraestructura no se muestran al usuario.
- El administrador no recibe contenido clínico privado, tampoco por joins, RPC, auditoría o mensajes de error. El psicólogo solo accede a pacientes con relación autorizada; cambiar IDs en una petición no amplía el acceso. PD-01/PD-02 siguen bloqueadas.
- La creación de sesiones clínicas está limitada a citas realizadas y relaciones autorizadas. La interfaz actual expone consulta de historiales y resúmenes; no habilita publicación clínica mientras PD-01/PD-02 estén pendientes.
- Para pruebas de RLS no basta el SQL Editor privilegiado: se deben usar sesiones reales de paciente, psicólogo y administrador.

## Sistema de diseño

La identidad visual es una propuesta de interfaz, no una marca definitiva. Prioriza calma, legibilidad y confianza: superficies claras, verde profundo y acentos menta.

| Muestra | Token | Hex | Uso |
|---|---|---|---|
| ![](https://img.shields.io/badge/-173F3B-173F3B?style=flat-square) | `--green-dark` | `#173F3B` | Cabecera de autenticación, marca y títulos. |
| ![](https://img.shields.io/badge/-116B61-116B61?style=flat-square) | `--green` | `#116B61` | Botones primarios, eyebrows y foco de controles. |
| ![](https://img.shields.io/badge/-168276-168276?style=flat-square) | `--accent` | `#168276` | Acento secundario declarado en los tokens. |
| ![](https://img.shields.io/badge/-E5F3EF-E5F3EF?style=flat-square) | `--mint` | `#E5F3EF` | Fondos suaves, chips y tarjetas destacadas. |
| ![](https://img.shields.io/badge/-F5F8F7-F5F8F7?style=flat-square) | `--background` | `#F5F8F7` | Fondo general del portal. |
| ![](https://img.shields.io/badge/-FFFFFF-FFFFFF?style=flat-square&labelColor=D7E3E0) | `--surface` | `#FFFFFF` | Tarjetas, formularios y contenido. |
| ![](https://img.shields.io/badge/-203331-203331?style=flat-square) | `--ink` | `#203331` | Texto principal. |
| ![](https://img.shields.io/badge/-4B605E-4B605E?style=flat-square) | `--muted` | `#4B605E` | Texto secundario y metadatos. |
| ![](https://img.shields.io/badge/-D7E3E0-D7E3E0?style=flat-square) | `--line` | `#D7E3E0` | Bordes y separadores. |
| ![](https://img.shields.io/badge/-9CB2AD-9CB2AD?style=flat-square) | `--control-border` | `#9CB2AD` | Bordes de inputs y controles de formulario. |
| ![](https://img.shields.io/badge/-AA4E4E-AA4E4E?style=flat-square) | `--danger` | `#AA4E4E` | Errores y alertas. |

> La hoja declara un refinamiento posterior de los tokens; los valores de esta tabla son los efectivos por cascada.

**Tipografía y ritmo**

- **Manrope** 400–800 desde Google Fonts, con `system-ui` como respaldo. Texto secundario de 11–13 px, cuerpo de 14–16 px y títulos de 18–62 px, los principales con `clamp()` y `letter-spacing` negativo.
- Espaciado en 8, 12, 16, 24 y 32 px; radios de 8–16 px, con 10 px en controles y 14 px en tarjetas, además de chips de rol y estado en forma de píldora.
- Bordes suaves, sombras discretas y sin gradientes decorativos. El color no es la única señal de estado: siempre hay texto.
- Breakpoints principales en 850, 650 y 380 px. La navegación pasa a una barra horizontal desplazable en móvil.
- Enlace para saltar al contenido, foco visible de 3 px, etiquetas persistentes, errores asociados y soporte de `prefers-reduced-motion`.
- Objetivo de contraste WCAG 2.2 AA; debe comprobarse en la interfaz real, no solo en la compilación.

La referencia ampliada está en [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md). Los tokens vigentes se declaran en [`src/index.css`](src/index.css).

## Estructura del proyecto

```text
.
├── src/
│   ├── assets/                    # Recursos estáticos del starter
│   ├── framework/                 # Motor RSC/SSR/CSR del starter. No modificar.
│   ├── components/ui/             # Button, Field, EmptyState, CalendarioHorarios
│   ├── features/
│   │   ├── auth/                  # Sesión, registro, recuperación e invitación
│   │   ├── usuarios/              # Perfil propio
│   │   ├── pacientes/             # Datos del paciente e invitación
│   │   ├── psicologos/            # Directorio y especialidad
│   │   ├── disponibilidades/      # Bloques y horarios
│   │   ├── citas/                 # Agenda y transiciones
│   │   ├── pagos/                 # Consulta y gestión administrativa
│   │   ├── tarifas/               # Tarifa única
│   │   ├── qr-pagos/              # QR vigente e historial
│   │   ├── comprobantes/          # Evidencia privada
│   │   ├── historiales-clinicos/  # Lectura clínica autorizada
│   │   └── resumenes-clinicos/    # Resumen autorizado
│   ├── lib/
│   │   ├── supabase/              # Cliente, contratos y errores de Storage
│   │   └── utils/                 # Fechas y zona America/La_Paz
│   ├── root.tsx                   # Documento HTML
│   ├── index.css                  # Tokens, layout y responsive
│   ├── action.tsx                 # Ejemplo del starter RSC (no usado por el portal)
│   └── client.tsx                 # Ejemplo del starter RSC (no usado por el portal)
├── supabase/
│   ├── migrations/                # Migración única del backend
│   ├── functions/crear-paciente/  # Alta administrativa por invitación
│   └── config.jsonc               # Configuración local de Supabase
├── docs/
│   ├── reglas_negocio_...md       # RN, CU y decisiones PD
│   ├── DESIGN_SYSTEM.md           # Sistema visual propuesto
│   └── esquema_completo.sql       # Esquema de referencia
├── scripts/start.mjs              # Servidor Node para producción
├── public/                        # Activos estáticos
├── vite.config.ts                 # Entornos rsc, ssr y client
├── tsconfig.json
├── .node-version                  # Node 24.22.1
├── .env.example
└── AGENTS.md                      # Reglas de trabajo del agente
```

`src/framework/` es el motor de bajo nivel del starter RSC y no debe modificarse para improvisar rutas, sesión o Server Actions. La lógica de negocio vive en `src/features/`.

## Puesta en marcha

### Requisitos

- Node.js `>=22.12.0 <25` (se recomienda `24.22.1`, fijado en `.node-version`).
- npm.
- Un proyecto Supabase con Auth, PostgreSQL y Storage.
- Opcional: Supabase CLI para migraciones, funciones y secretos.

### Instalación

```bash
npm install
cp .env.example .env   # En Windows: copy .env.example .env
# Completa VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
npm run dev
```

Vite inicia el entorno de desarrollo en `http://localhost:5173` por defecto.

> Si usas Supabase local, el `site_url` de `supabase/config.jsonc` apunta a `http://127.0.0.1:3000`. Ajusta `site_url` y `additional_redirect_urls` a tu origen de Vite (`http://localhost:5173`), o abre la app en `http://127.0.0.1:3000` tras iniciar Vite con `npm run dev -- --port 3000`.

### Scripts disponibles

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con HMR y RSC. |
| `npm run build` | Construye los entornos `rsc`, `ssr` y `client` en `dist/`. |
| `npm start` | Servidor Node de producción; requiere `npm run build` previo. Usa `PORT` (3000 por defecto). |
| `npm run preview` | Vista previa del build con Vite. |

> No hay scripts de lint, typecheck ni tests en `package.json`. La comprobación de compilación disponible es `npm run build`; no hay un typecheck separado. Las pruebas de RLS/RPC requieren sesiones reales y un entorno de pruebas.

### Variables de entorno

| Variable | Dónde se usa | Propósito |
|---|---|---|
| `VITE_SUPABASE_URL` | Build / navegador | URL pública del proyecto Supabase. |
| `VITE_SUPABASE_ANON_KEY` | Build / navegador | Clave publicable/anon. Es pública por diseño; RLS protege los datos. |
| `CONSULTORIO_ALLOWED_ORIGINS` | Edge Function | Orígenes exactos permitidos, separados por coma. |
| `CONSULTORIO_INVITE_REDIRECT` | Edge Function | URL de finalización de invitación, normalmente `/invitacion`. |
| `SUPABASE_URL` | Edge Function | Inyectada por Supabase. |
| `SUPABASE_ANON_KEY` | Edge Function | Inyectada por Supabase. |
| `SUPABASE_SERVICE_ROLE_KEY` | Edge Function | Inyectada por Supabase; **nunca** en el frontend. |
| `PORT` | Servidor Node | Puerto de `npm start`; 3000 por defecto. |

> [!WARNING]
> No uses `service_role`, secretos de SMTP ni claves privadas en variables `VITE_*`: todo lo que empieza con `VITE_` se incluye en el bundle del navegador. Si el proyecto se despliega en un servicio como Render, define las variables `VITE_*` antes del build y `PORT` en runtime.

## Configuración de Supabase

La migración es un contrato para una base existente. **No es un instalador desde cero.** El procedimiento seguro es:

1. **Respaldar** la base y revisar la migración en un proyecto de pruebas.
2. Ejecutar `supabase/migrations/20261204000000_backend_supabase.sql` como `postgres` en el SQL Editor. La migración abre una transacción, adquiere bloqueos y aborta si encuentra datos históricos incompatibles.
3. Verificar RLS, GRANT, funciones, buckets y el job de Cron con sesiones de los tres roles. No validar RLS solo desde el SQL Editor privilegiado.
4. Desplegar la Edge Function y configurar sus secretos:

```bash
npx supabase functions deploy crear-paciente
npx supabase secrets set \
  CONSULTORIO_ALLOWED_ORIGINS="https://tu-app.example" \
  CONSULTORIO_INVITE_REDIRECT="https://tu-app.example/invitacion"
```

> La Edge Function se despliega con `verify_jwt: false` en `supabase/config.jsonc` e implementa su propia comprobación. Valida el token con `auth.getUser(token)` y exige `mi_contexto.rol = administrador` antes de usar Auth Admin.

5. Configurar en Auth la URL del sitio, la allowlist de redirección `/invitacion` y el SMTP de invitación/recuperación.
6. Crear las cuentas iniciales de psicólogos y administradores con un operador de confianza mediante Auth Admin y `app_metadata.consultorio_rol`. Nunca aceptar `consultorio_rol`, `rol_id` ni privilegios en el autorregistro.
7. Entrar como administrador y configurar la **tarifa real** y el **QR vigente**. No hay tarifa ni imagen por defecto; sin tarifa válida se bloquea el agendamiento.

Comprobaciones útiles:

```sql
-- Job de actualización automática de estados
select jobname, schedule, active
from cron.job
where jobname = 'consultorio-estados-citas';

-- Buckets privados y límites
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id in ('qr-pagos', 'comprobantes');
```

> [!CAUTION]
> No ejecutes las políticas antiguas después de esta migración. No amplíes permisos desde el cliente para “hacer pasar” una operación. Si el esquema real contradice una regla, registra el conflicto y prepara una migración revisable.

## Despliegue

```bash
npm run build
PORT=3000 npm start
```

`scripts/start.mjs` sirve los activos de `dist/client`, delega el resto a `dist/rsc/index.js`, rechaza `POST` de otro origen y aplica `Cache-Control: private, no-store` a las respuestas de la aplicación. Los activos de `/assets/` se cachean como inmutables.

- Si hay un proxy inverso, conserva `X-Forwarded-Host` y `X-Forwarded-Proto`; el servidor los usa para reconstruir la URL y validar el origen.
- Define `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` antes del build.
- Configura `CONSULTORIO_ALLOWED_ORIGINS` con el origen exacto del despliegue, sin comodines.
- El repositorio no afirma un despliegue activo: la disponibilidad real depende del proyecto Supabase y del host configurados.

## Calidad y pruebas

| Tipo | Estado actual | Nota |
|---|---|---|
| Build de producción | Script disponible | `npm run build`; no hay typecheck separado y no se declara ejecutado en este README. |
| Unitarias | No configuradas | Priorizar reglas puras de fechas, tarifas y validaciones. |
| Integración RLS/RPC | No configuradas | Usar sesiones reales de paciente, psicólogo y administrador. |
| End-to-end | No configuradas | Requiere infraestructura y datos de prueba. |

Casos mínimos recomendados:

- Límites exactos de 24 h y 2 h: justo antes, exactamente y justo después, con zona `America/La_Paz` y un navegador en otra zona.
- Dos solicitudes simultáneas para el mismo horario: solo una reserva válida.
- Fallo al crear el pago: la cita se revierte completa.
- Reprogramación fallida: la cita original conserva horario, pago y tarifa.
- Cancelación: libera el hueco; el pago no cambia ni se devuelve.
- Cambio de tarifa: no altera citas existentes ni reprogramadas.
- Archivos válidos, excedidos, MIME inválido y rutas de otro usuario.
- Comprobante en estado no permitido; reenvío en revisión conserva los anteriores.
- Matriz negativa: paciente A no lee ni escribe datos de B; psicólogo no muta pagos; administrador no ve contenido clínico.
- Cron idempotente: ejecuciones repetidas no duplican transiciones.

No se deben usar datos reales de pacientes en fixtures, capturas, logs ni ejemplos.

## Decisiones pendientes

| ID | Decisión pendiente | Efecto actual |
|---|---|---|
| **PD-01** | Establecimiento y retiro de la relación psicólogo–paciente. | No hay UI para conceder relaciones; la pantalla de historiales puede quedar vacía. |
| **PD-02** | Publicación, contenido y retirada del resumen clínico. | La publicación no está habilitada desde la API; el paciente solo ve resúmenes publicados y autorizados. |
| **PD-03** | Efectos de desactivar o reactivar una cuenta. | La desactivación está bloqueada; no se habilitan cambios de `activo`. |
| **PD-04** | Correcciones de pagos realizados o devolución a pendiente. | Las transiciones de retroceso están denegadas. |
| **PD-05** | Comprobantes adicionales en pendiente y realizado. | Se permite el primer envío en pendiente y el reenvío en revisión; los demás casos quedan bloqueados. |

Estas restricciones son decisiones de mínimo privilegio, no reglas de negocio aprobadas. No deben presentarse como funcionalidad terminada.

## Convenciones de contribución

Antes de cambiar código, identifica el actor, el caso de uso (CU), las reglas (RN), las tablas, los permisos, los estados y los criterios de aceptación. Implementa el cambio mínimo coherente y evita refactorizaciones ajenas.

- No modificar `src/framework/` ni introducir Next.js, Express, un ORM u otro backend.
- No instalar dependencias, ejecutar migraciones remotas ni desplegar sin autorización.
- No usar `select('*')` sobre datos clínicos o usuarios sensibles.
- No mutar tarifas, agenda, pagos, QR ni comprobantes fuera de las RPC. Los perfiles propios solo actualizan las columnas permitidas por RLS.
- Mantener `America/La_Paz`, los snapshots de tarifa y la atomicidad cita + pago.
- Validar en servidor/BD, no solo en la UI. Ocultar un botón no es autorizar.
- Actualizar estados de carga, error y vacío; no mostrar éxito optimista en operaciones críticas.
- Ejecutar `npm run build` antes de entregar y documentar las pruebas omitidas.

Checklist de revisión:

- [ ] Respeta las RN/CU y la matriz de roles.
- [ ] No expone secretos ni datos clínicos en el bundle, logs o props.
- [ ] Usa RPC para mutaciones administrativas y transaccionales.
- [ ] Conserva plazos, zona horaria, tarifa y pago original.
- [ ] Maneja errores de concurrencia y actualiza la vista.
- [ ] No incluye datos reales en ejemplos o fixtures.
- [ ] El build de producción pasa.

## Créditos y licencia

- Motor RSC/SSR/CSR basado en el [starter de `@vitejs/plugin-rsc`](https://github.com/vitejs/vite-plugin-react/tree/main/packages/plugin-rsc/examples/starter).
- Backend, Auth, Storage y Data API sobre [Supabase](https://supabase.com/).
- Tipografía [Manrope](https://fonts.google.com/specimen/Manrope).
- Reglas funcionales en [`docs/reglas_negocio_sistema_consultoria_psicologica_corregidas.md`](docs/reglas_negocio_sistema_consultoria_psicologica_corregidas.md).

El campo `license` de `package.json` declara **MIT**. Si el proyecto se publica, agrega el archivo `LICENSE` correspondiente.

<div align="center">

<sub>Documentación mantenida junto al código. Las reglas de negocio y el esquema desplegado prevalecen sobre este README.</sub>

</div>
