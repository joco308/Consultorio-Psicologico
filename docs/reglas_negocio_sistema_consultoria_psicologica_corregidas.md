# Reglas de negocio del Sistema de Gestión de Citas y Atención Psicológica

## 1. Propósito y alcance

Estas reglas especifican la gestión de cuentas, pacientes, disponibilidad, citas, pagos e información clínica del consultorio. Delimitan las funciones de Paciente, Psicólogo y Administrador/recepcionista, junto con los procesos automáticos del sistema.

La generación de reportes (CU-07) queda fuera del alcance de esta versión, conforme a RN-010. Las definiciones que todavía requieren una decisión de negocio se identifican en la sección 6.2.

Registrar una cita y confirmar la asistencia son acciones distintas: el agendamiento crea una cita *pendiente* y CU-11 confirma posteriormente su asistencia. La confirmación de asistencia también es independiente de la validación del pago.

## 2. Actores y límites de acceso

| Actor | Funciones descritas | Límites expresos |
|---|---|---|
| Paciente | Crear cuenta; iniciar sesión; consultar disponibilidad, tarifa, QR e instrucciones de pago; agendar y consultar sus citas; reprogramar sus citas pendientes; cancelar sus citas pendientes o confirmadas; confirmar su asistencia (CU-11) hasta 2 horas antes de la cita; enviar comprobante de pago; consultar el resumen clínico habilitado. | Solo puede acceder a sus propias citas y a la información clínica que el sistema autorice como visible. No accede al historial clínico completo por defecto. No valida pagos. |
| Psicólogo | Iniciar sesión; consultar disponibilidad; consultar información e historial clínico de sus pacientes; crear, consultar y actualizar historiales clínicos. | No participa en la gestión administrativa de pagos. |
| Administrador/recepcionista | Iniciar sesión; crear cuentas de pacientes; agendar citas en nombre de pacientes; consultar citas; reprogramar citas pendientes; cancelar citas pendientes o confirmadas; confirmar citas; gestionar pacientes; consultar y modificar disponibilidad; consultar y editar la tarifa por hora; subir la imagen del QR de pago; revisar comprobantes y gestionar el estado de los pagos. | No puede crear, modificar ni consultar información clínica privada ni el historial clínico completo. |
| Sistema | Calcular el monto de la cita; crear el registro de pago asociado; cancelar automáticamente las citas no confirmadas a tiempo; marcar como realizadas las citas ya cumplidas. | — |

## 3. Reglas de negocio

### A. Usuarios, cuentas y roles

**RN-001 — Roles reconocidos**   
El sistema debe manejar tres roles: Paciente, Psicólogo y Administrador/recepcionista. Las funciones disponibles deben corresponder al rol de la cuenta autenticada.

**RN-002 — Creación de cuenta de paciente**   
El Paciente puede crear su propia cuenta. El Administrador/recepcionista también puede crear cuentas de pacientes como parte de la gestión administrativa (CU-01 y CU-08).

**RN-003 — Inicio de sesión por rol**   
Paciente, Psicólogo y Administrador/recepcionista deben iniciar sesión para utilizar las funciones privadas correspondientes a su rol. El Administrador/recepcionista tiene su propia cuenta y también debe iniciar sesión.

**RN-004 — Protección de credenciales**   
Las credenciales deben protegerse. No deben quedar expuestas a otros usuarios.

**RN-005 — Acceso del paciente a sus propios datos**   
El Paciente solo puede consultar sus propias citas y el resumen clínico que el sistema habilite para él. No debe consultar ni modificar datos de otros pacientes.

**RN-006 — Acceso clínico del psicólogo**   
El Psicólogo puede consultar y administrar el historial clínico de sus pacientes para realizar el seguimiento profesional. Este permiso no autoriza el acceso irrestricto a todos los historiales. La forma de establecer y retirar la relación entre psicólogo y paciente, y sus efectos sobre el acceso histórico, debe definirse según la sección 6.2 (PD-01).

**RN-007 — Restricción clínica del Administrador/recepcionista**   
El Administrador/recepcionista no puede crear, modificar ni consultar el historial clínico completo ni información clínica privada. Sus permisos se limitan a información administrativa necesaria para sus funciones.

**RN-008 — Control de acceso basado en roles**   
El sistema debe aplicar permisos diferenciados entre Paciente, Psicólogo y Administrador/recepcionista y proteger especialmente el historial clínico. La autorización debe comprobarse también al ejecutar la operación, no solo al ocultar opciones de pantalla.

### B. Gestión de pacientes

**RN-009 — Gestión administrativa de pacientes**   
El Administrador/recepcionista puede gestionar pacientes y sus datos administrativos, incluyendo la creación de cuentas. Puede crear y editar los datos de identificación y contacto del paciente y **desactivar** pacientes en lugar de eliminarlos. No puede crear, editar ni consultar datos clínicos (RN-007). Los efectos de la desactivación sobre el acceso, las citas, los pagos y una eventual reactivación requieren la definición indicada en la sección 6.2 (PD-03).

**RN-010 — Reportes administrativos**   
La generación de reportes queda fuera del alcance de esta versión (CU-07). No se definen reportes, filtros ni exportaciones.

**RN-011 — Reportes y datos clínicos**   
Sin aplicación al no existir reportes. La restricción de acceso del Administrador/recepcionista a la información clínica se mantiene en RN-007 y RN-052.

### C. Disponibilidad y agenda

**RN-012 — Administración de disponibilidad**   
El Administrador/recepcionista puede consultar y modificar las fechas y horas disponibles (CU-09 y CU-12). El informe no asigna al Psicólogo la modificación administrativa de horarios.

**RN-013 — Consulta de disponibilidad**   
Paciente, Psicólogo y Administrador/recepcionista pueden consultar fechas y horas disponibles (CU-09). La consulta debe reflejar la disponibilidad registrada para el psicólogo correspondiente.

**RN-014 — Consulta de agenda del psicólogo**   
El Psicólogo puede consultar la agenda y el historial de citas relacionados con sus pacientes. El sistema debe mostrar información necesaria para su trabajo profesional, respetando la privacidad.

**RN-015 — Coherencia entre disponibilidad y citas**   
Al modificar una fecha u horario disponible, el sistema debe comprobar las citas ya registradas. Si el horario tiene una cita *pendiente* o *confirmada*, el sistema **bloquea** la modificación o eliminación. Para cambiarlo, el Administrador/recepcionista debe resolver primero la cita: si está *pendiente*, puede reprogramarla o cancelarla; si está *confirmada*, solo puede cancelarla. Estas acciones deben respetar RN-024, RN-025 y los plazos de RN-066. Si ninguna acción está permitida, el cambio de disponibilidad continúa bloqueado. Los horarios sin cita activa pueden modificarse libremente.

**RN-016 — No duplicidad de citas del mismo psicólogo**   
Un mismo Psicólogo no puede tener dos o más citas activas (pendiente o confirmada) asignadas para la misma fecha y horario. El sistema debe verificar la disponibilidad antes de asignar una cita y prevenir conflictos incluso ante solicitudes concurrentes.

**RN-017 — Horario ofrecido**   
Una cita solo puede asignarse a una fecha y hora que figure como disponible para el Psicólogo seleccionado. No se deben aceptar horarios arbitrarios fuera de la disponibilidad registrada.

**RN-076 — Zona horaria y horarios**   
Todos los horarios y plazos (24 h, 2 h, inicio y fin de la cita) se calculan en la zona horaria **America/La_Paz (UTC-4)**. Los horarios de las citas inician en hora exacta, al durar cada cita 1 hora.

### D. Agendamiento, confirmación y mantenimiento de citas

**RN-018 — Quién puede agendar**   
El Paciente puede agendar directamente. El Administrador/recepcionista también puede registrar una cita en nombre de un paciente (CU-03).

**RN-019 — Identificación y estado de una cita**   
Cada cita debe quedar asociada, como mínimo, a un paciente, un psicólogo, una fecha y un horario, y debe tener siempre uno de estos cuatro estados: **pendiente, confirmada, cancelada o realizada**. Su significado y transiciones se detallan en la sección 4.

**RN-020 — Verificación antes de registrar**   
Antes de agendar, debe consultarse la disponibilidad y verificarse que la fecha y hora seleccionadas estén libres. Esta verificación es obligatoria tanto si agenda el Paciente como si registra la cita el Administrador/recepcionista.

**RN-021 — Confirmación del resultado de agendamiento**   
El sistema debe comunicar si la cita quedó registrada. No debe informar éxito si falló la validación de disponibilidad o el guardado.

**RN-022 — Quién puede confirmar una cita**   
El Paciente titular de la cita (confirmando su asistencia) o el Administrador/recepcionista pueden confirmar la cita mediante CU-11. La confirmación de la cita es distinta de la validación del pago: ninguna de las dos acciones realiza automáticamente la otra.

**RN-023 — Consulta del historial de citas**   
El Paciente puede consultar sus citas. El Administrador/recepcionista puede consultar el historial de citas para realizar tareas administrativas. El Psicólogo consulta la agenda y el historial de citas relacionado con sus pacientes.

**RN-024 — Reprogramación de una cita**   
El Paciente titular y el Administrador/recepcionista pueden reprogramar únicamente citas en estado *pendiente* (CU-05), con al menos **2 horas** de anticipación respecto al inicio de la cita original, incluido el momento exacto en que faltan 2 horas. La nueva fecha y hora deben cumplir la disponibilidad, la regla de no duplicidad y una anticipación mínima de **24 horas** respecto al momento de la reprogramación. Las citas *confirmadas*, *canceladas* o *realizadas* no pueden reprogramarse.

**RN-025 — Cancelación de una cita**   
El Paciente titular y el Administrador/recepcionista pueden cancelar una cita *pendiente* o *confirmada* (CU-06) únicamente con al menos **2 horas** de anticipación a su inicio, incluido el momento exacto en que faltan 2 horas (RN-066). El actor solo debe operar sobre una cita que esté autorizado a gestionar.

**RN-026 — Reprogramación consistente**   
La reprogramación debe dejar la cita vinculada al nuevo horario y liberar el anterior solo cuando el cambio haya sido registrado correctamente. Si no se puede reservar el nuevo horario, la cita anterior debe conservarse sin cambios.

**RN-027 — Cancelación y disponibilidad**   
Una cita cancelada (manual o automáticamente) no debe seguir bloqueando la fecha y hora como cita activa. La disponibilidad debe actualizarse de forma consistente con el estado de la cita.

**RN-028 — Anticipación mínima para agendar**   
Una cita solo puede agendarse con al menos **24 horas** de anticipación respecto a su hora de inicio. No se define una anticipación máxima. La regla se aplica igualmente cuando agenda el Administrador/recepcionista.

**RN-064 — Plazo para confirmar la cita**   
El Paciente titular o el Administrador/recepcionista pueden confirmar una cita *pendiente* mediante CU-11 con al menos **2 horas** de anticipación a su inicio. La confirmación está permitida exactamente 2 horas antes; cuando faltan menos de 2 horas, ya no puede confirmarse.

**RN-065 — Cancelación automática por falta de confirmación**   
Si una cita sigue en estado *pendiente* cuando faltan menos de 2 horas para su inicio, el sistema la pasa automáticamente a *cancelada* y libera el horario. El estado del pago no influye en esta regla.

**RN-066 — Plazos para reprogramar y cancelar**   
La **reprogramación** solo se permite para citas *pendientes*. La **cancelación manual** se permite para citas *pendientes* o *confirmadas*. Ambas operaciones requieren al menos **2 horas** de anticipación respecto al inicio de la cita original, incluido el momento exacto en que faltan 2 horas. Con menos de 2 horas, ninguna de las dos operaciones está permitida. Una cita que siga *pendiente* en esa ventana se cancela automáticamente (RN-065). El Administrador/recepcionista está sujeto a los mismos plazos.

**RN-067 — Efecto de la reprogramación**   
Al reprogramar una cita *pendiente*, se conserva su registro de Pago, la tarifa y el monto originales (RN-062); no se crea un nuevo pago. El nuevo horario debe cumplir la disponibilidad y una anticipación mínima de **24 horas** respecto al momento de la reprogramación. La cita **permanece en estado pendiente** y su asistencia debe confirmarse para el nuevo horario dentro del plazo de RN-064.

**RN-068 — Cita realizada**   
Una cita *confirmada* pasa automáticamente a *realizada* cuando finaliza su hora programada. El sistema no registra inasistencias como estado separado. Por tanto, el estado *realizada* indica que finalizó el horario de una cita confirmada; por sí solo no acredita que el paciente haya asistido ni que se haya prestado atención clínica.

**RN-069 — Estados finales**   
Una cita *cancelada* o *realizada* no puede confirmarse, reprogramarse ni cancelarse nuevamente.

### E. Pagos

**RN-029 — Creación automática del registro de pago**   
Cada vez que el sistema registra una cita, debe crear automáticamente un registro (entidad) de pago para esa cita. Esto aplica tanto cuando agenda el Paciente como cuando el Administrador/recepcionista registra la cita en nombre del paciente. El administrador no debe crear manualmente ese registro.

**RN-030 — Asociación automática entre pago y cita**   
Toda cita registrada debe quedar asociada a exactamente un registro de Pago, creado automáticamente durante el mismo agendamiento. No puede completarse ni conservarse el alta de una cita sin su Pago asociado. Esta asociación debe respetar la atomicidad de RN-034 y el pago único de RN-073.

**RN-031 — Estado inicial del registro**   
El registro de pago se crea con estado **pendiente**. La creación de la entidad no significa que el paciente ya haya pagado ni que el pago haya sido validado.

**RN-032 — Creación automática, sin intervención administrativa**   
La creación y asociación del registro de pago forman parte del proceso de agendamiento y las ejecuta el sistema. El Administrador/recepcionista no debe ingresar manualmente un nuevo pago para que la cita tenga su registro asociado.

**RN-033 — Gestión administrativa del pago**   
El Administrador/recepcionista es el único que revisa y modifica el estado del registro de pago existente mediante CU-13. Esto no crea otra entidad de pago.

**RN-034 — Integridad y atomicidad entre cita y pago**   
El pago debe referenciar una cita existente y corresponder al paciente de esa cita. El alta de la cita, la reserva del horario y la creación de su único registro de Pago deben completarse como una sola operación atómica: **se guardan todos los cambios o se revierte la operación completa**. Si falla cualquiera de estos pasos, no deben quedar una cita ni un pago creados por esa operación, el horario debe conservar su disponibilidad anterior y el sistema debe informar el fallo.

**RN-035 — Cita y pago son independientes**   
La cita puede estar *confirmada* aunque el pago siga *pendiente* o *en revisión*, y el pago puede quedar *realizado* después de que la cita ya se haya llevado a cabo. Confirmar la cita no cambia el estado del pago, y validar el pago no confirma la cita. La confirmación de la cita no exige pago previo ni su revisión.

**RN-070 — Estados del pago**   
El pago tiene tres estados:

- **Pendiente**: aún no se ha verificado el pago. Es el estado inicial. Si se adjunta un comprobante mientras está *pendiente*, conserva ese estado hasta que el Administrador/recepcionista lo cambie.
- **En revisión**: el Administrador/recepcionista detectó algo irregular (por ejemplo, el comprobante no coincide o el abono no aparece) y el asunto debe aclararse.
- **Realizado**: el Administrador/recepcionista verificó o confirmó la recepción del pago.

Las transiciones descritas se recogen en la sección 4.5. Las correcciones de estado que todavía no tienen una regla se identifican en la sección 6.2 (PD-04).

**RN-036 — Consulta del QR de pago**   
El Paciente puede consultar el QR del consultorio y las instrucciones para realizar el abono de su cita, junto con el monto que corresponde a su pago. Si aún no se ha subido ningún QR, el sistema debe indicarlo y no mostrar un QR vacío o inválido.

**RN-075 — QR único del consultorio**   
Existe un solo QR de pago para todo el consultorio; no se genera un QR distinto por cita ni por pago. El Administrador/recepcionista sube la imagen del QR (CU-24) y el sistema siempre muestra a los Pacientes **la última imagen subida**. El sistema registra quién y cuándo subió cada imagen y conserva de forma permanente las anteriores, aunque no se muestren. Se admiten imágenes JPG o PNG de hasta 5 MB. Como el QR no codifica el monto, el monto a pagar se muestra por separado.

**RN-071 — Pago digital antes de la cita**   
El Paciente puede pagar antes de su cita escaneando el QR. En ese caso debe enviar su comprobante (CU-23) y el Administrador/recepcionista lo revisa (CU-13).

**RN-037 — Envío del comprobante**   
Después de realizar el pago mediante el QR, el Paciente titular puede enviar o adjuntar el comprobante asociado a su registro de Pago. El comprobante debe quedar vinculado a la cita y al pago correctos. Se admiten archivos **JPG, PNG o PDF** de hasta **5 MB**. Los comprobantes se conservan de forma permanente, aunque se envíe uno nuevo. Toda carga autorizada conserva el estado actual del pago: un pago *pendiente* sigue *pendiente* y uno *en revisión* sigue *en revisión*. El reenvío mientras está *en revisión* está permitido por RN-041; la admisión de comprobantes adicionales en otros estados debe completarse según la sección 6.2 (PD-05).

**RN-038 — Enviar comprobante no valida el pago**   
La recepción o carga de un comprobante solo indica que el Paciente presentó evidencia. La carga no modifica automáticamente el estado del pago: no lo marca como *realizado* ni lo devuelve a *pendiente* si estaba *en revisión*. Los cambios de estado corresponden exclusivamente al Administrador/recepcionista (RN-039).

**RN-039 — Validación exclusiva por el Administrador/recepcionista**   
Solo el Administrador/recepcionista puede revisar el comprobante y cambiar el estado del pago (CU-13). El Paciente puede enviar evidencia y consultar el estado, pero no puede cambiarlo. El Psicólogo tampoco gestiona pagos.

**RN-040 — Verificación del abono**   
Para marcar un pago como *realizado* a partir de un comprobante, el Administrador/recepcionista debe revisarlo y verificar que el abono se haya recibido por el medio de pago del consultorio. La imagen o archivo del comprobante, por sí solo, no demuestra que el dinero haya sido abonado.

**RN-072 — Pago en físico o posterior a la cita**   
Si el Paciente paga en efectivo o presencialmente, o paga después de la cita, el Administrador/recepcionista modifica manualmente el estado del pago a *realizado*. Esto puede hacerse antes o después de la cita, y solo lo hace el Administrador/recepcionista.

**RN-041 — Pago observado (en revisión)**   
Si el Paciente pagó digitalmente y envió su comprobante, pero el abono no se refleja o hay algo irregular, el Administrador/recepcionista no marca el pago como realizado: lo deja **en revisión**. La situación se aclara el día de la cita, antes o después de ella, y una vez aclarada y verificada la recepción del abono el Administrador/recepcionista cambia el estado a *realizado*. Mientras el pago esté *en revisión*, el Paciente titular puede enviar un nuevo comprobante; el reenvío conserva el estado *en revisión* hasta que el Administrador/recepcionista lo cambie.

**RN-042 — Trazabilidad de la gestión del pago**   
El sistema debe conservar quién cambió el estado del pago, cuándo lo hizo y el nuevo estado. Solo el Administrador/recepcionista autorizado puede guardar estos cambios.

**RN-073 — Pago único por el total**   
Cada cita tiene un único pago por el monto total. No se contemplan pagos parciales ni pagos fraccionados.

**RN-074 — Sin devoluciones**   
El sistema no gestiona devoluciones. Si una cita se cancela (manual o automáticamente) o no se realiza, el registro de pago conserva su estado y no se genera ningún reembolso.

### F. Información clínica e historial

**RN-043 — Administración profesional del historial clínico**   
El Psicólogo puede crear, consultar y actualizar el historial clínico del paciente mediante CU-16, CU-17 y CU-18.

**RN-044 — Diferencia entre historial completo y resumen clínico**   
El historial clínico completo es de gestión profesional del Psicólogo. El Paciente solo consulta un resumen clínico con la información que el sistema habilite para su visualización (CU-15).

**RN-045 — Acceso del paciente según autorización**   
El Paciente no debe tener acceso automático a todo el historial clínico. La información visible debe limitarse al resumen autorizado. El responsable de autorizarlo, el contenido que puede publicarse y las condiciones para actualizar o retirar esa autorización deben definirse según la sección 6.2 (PD-02).

**RN-046 — Restricción clínica del Administrador/recepcionista**   
El Administrador/recepcionista no puede crear, modificar ni consultar el historial clínico completo ni información clínica privada. Sus funciones administrativas no habilitan acceso clínico.

**RN-047 — Asociación del historial con el paciente**   
Cada historial clínico debe corresponder a un paciente identificado. El sistema debe evitar historiales sin paciente asociado o vinculados a una persona equivocada.

**RN-048 — Actualización del historial**   
El Psicólogo puede actualizar el historial para incorporar información derivada de la atención psicológica. Consultar el historial no obliga a modificarlo; la actualización es una acción separada (CU-18 extiende CU-17).

**RN-049 — Trazabilidad de cambios clínicos**   
Las modificaciones del historial quedan registradas para facilitar su seguimiento e integridad, guardando quién realizó el cambio y cuándo.

**RN-050 — Contenido de registros clínicos**   
La función se formula como creación, consulta y actualización del historial clínico. El resumen que ve el Paciente es el que el sistema habilita para su visualización (RN-044 y RN-045). El detalle de campos se define en el diseño.

### G. Integridad, privacidad, calidad y tarifa

**RN-051 — Integridad entre entidades**   
El sistema debe mantener consistencia entre pacientes, citas, pagos e información clínica (RNF03). No deben quedar pagos sin cita ni historiales clínicos sin paciente relacionado.

**RN-052 — Privacidad según rol**   
La información psicológica debe estar protegida y ser accesible únicamente de acuerdo con los permisos de cada rol (RNF02). En particular, el acceso administrativo a datos de citas o pagos no concede acceso a información clínica.

**RN-053 — Disponibilidad del servicio**   
Cuando el servicio esté operativo, el sistema debe permitir consultar citas y disponibilidad (RNF05).

**RN-054 — Rendimiento de consultas**   
Las consultas de disponibilidad y citas deben responder en un tiempo razonable (RNF06).

**RN-055 — Usabilidad del agendamiento**   
La interfaz debe permitir que el Paciente realice el proceso de agendamiento de manera sencilla (RNF04).

**RN-056 — Validación y protección de consultas**   
Se recomienda validar los datos recibidos y utilizar consultas parametrizadas para reducir errores y vulnerabilidades como la inyección SQL.

**RN-057 — Consulta de la tarifa por hora**   
El Administrador/recepcionista puede consultar la tarifa vigente por hora antes de modificarla.

**RN-058 — Edición autorizada de la tarifa**   
Solo el Administrador/recepcionista puede editar la tarifa por hora. El sistema debe guardar la tarifa vigente y utilizarla en nuevos agendamientos. Existe una única tarifa vigente para todo el consultorio, no una por psicólogo.

**RN-059 — Moneda y validación de la tarifa**   
Todos los montos se expresan en **bolivianos (Bs)** con **dos decimales**. La tarifa debe ser un valor numérico mayor que cero. No se deben aceptar valores vacíos, negativos o iguales a cero. Si no existe una tarifa vigente válida, no se debe completar un nuevo agendamiento con un monto indeterminado.

**RN-060 — Duración de la cita**   
Toda cita dura exactamente **1 hora**. No se permiten fracciones de hora ni otras duraciones; el Paciente y el Administrador/recepcionista no eligen la duración.

**RN-061 — Cálculo del costo de la cita**   
El sistema calcula el monto total con la fórmula: **monto total = tarifa por hora vigente × duración (1 hora)**, es decir, el monto de la cita es igual a la tarifa por hora vigente, en bolivianos. Debe mostrarse al paciente antes de que confirme el agendamiento.

**RN-062 — Datos del pago y conservación del precio**   
El registro de Pago generado automáticamente debe conservar, como mínimo, la duración, la tarifa por hora aplicada y el monto total calculado. Si la tarifa cambia posteriormente, el monto ya asignado a una cita existente no se modifica; la nueva tarifa aplica solo a citas nuevas. **Si la cita se reprograma, conserva la tarifa y el monto originales.**

**RN-063 — Tarifa inválida durante el agendamiento**   
Si la tarifa no está configurada o no supera las validaciones, el sistema debe impedir completar el agendamiento y explicar que el costo no se pudo calcular. No debe crear la cita ni el Pago con un monto nulo o inválido.

## 4. Estados y plazos

### 4.1 Estados de la cita

| Estado | Cuándo se asigna | Quién o qué lo asigna |
|---|---|---|
| Pendiente | Al registrar la cita, y al reprogramarla. | Sistema |
| Confirmada | Cuando se confirma la asistencia de una cita pendiente con al menos 2 horas de anticipación. | Paciente titular o Administrador/recepcionista (CU-11) |
| Cancelada | Por cancelación manual con al menos 2 horas de anticipación, o automáticamente si sigue pendiente cuando faltan menos de 2 horas. | Paciente o Administrador/recepcionista (CU-06); Sistema (CU-25) |
| Realizada | Cuando una cita confirmada finaliza su hora programada. | Sistema (CU-25) |

### 4.2 Transiciones permitidas

| Desde | Hacia | Condición |
|---|---|---|
| Pendiente | Confirmada | Confirmación del Paciente titular o del Administrador/recepcionista, con al menos 2 horas de anticipación. |
| Pendiente | Cancelada | Cancelación manual con al menos 2 horas de anticipación, o cancelación automática al faltar menos de 2 horas. |
| Pendiente | Pendiente | Reprogramación con al menos 2 horas antes del inicio original y con un nuevo inicio situado al menos 24 horas después de la operación. |
| Confirmada | Cancelada | Cancelación manual con al menos 2 horas de anticipación. |
| Confirmada | Realizada | Fin de la hora programada. |
| Cancelada / Realizada | — | Estados finales; no admiten más cambios. |

### 4.3 Plazos

| Acción | Plazo |
|---|---|
| Agendar | Con al menos 24 horas de anticipación al inicio. |
| Confirmar | Solo citas pendientes, con al menos 2 horas de anticipación. |
| Cancelación automática | Si sigue pendiente cuando faltan menos de 2 horas. |
| Reprogramar | Solo citas pendientes, con al menos 2 horas antes del inicio original; el nuevo horario debe quedar al menos 24 horas después de la operación. |
| Cancelar manualmente | Citas pendientes o confirmadas, con al menos 2 horas de anticipación. |
| Validar o actualizar el pago | En cualquier momento, antes o después de la cita (solo Administrador/recepcionista). |

### 4.4 Estados del pago

| Estado | Significado | Quién lo asigna |
|---|---|---|
| Pendiente | Pago creado, sin verificar (con o sin comprobante adjunto). | Sistema, al crear la cita |
| En revisión | Comprobante o abono con irregularidades por aclarar. | Administrador/recepcionista |
| Realizado | Pago verificado o confirmado. | Administrador/recepcionista |

### 4.5 Transiciones de pago descritas

| Desde | Hacia | Actor y condición |
|---|---|---|
| Pendiente | En revisión | Administrador/recepcionista: detecta irregularidades en el comprobante o el abono. |
| Pendiente | Realizado | Administrador/recepcionista: verifica la recepción del pago digital o recibe el pago presencial. |
| En revisión | Realizado | Administrador/recepcionista: aclara la irregularidad y verifica la recepción del pago. |

La carga inicial o el reenvío autorizado de un comprobante no produce una transición de estado. Las condiciones para corregir un pago *realizado* o devolver un pago *en revisión* a *pendiente* todavía requieren la definición de PD-04; esta tabla no presenta esos casos como decisiones resueltas. Ninguna transición de pago modifica el estado de la cita.

## 5. Validaciones principales por proceso

### Agendar cita y calcular su costo (CU-03, CU-14 y CU-21)

1. Comprobar sesión activa y rol autorizado: Paciente o Administrador/recepcionista.
2. Identificar el paciente de la cita. Si agenda el Administrador/recepcionista, asociar correctamente la cita al paciente por quien realiza el trámite.
3. Seleccionar el Psicólogo, fecha y hora. La duración es siempre 1 hora y no se elige.
4. Verificar que el horario inicie con al menos 24 horas de anticipación.
5. Consultar y verificar que la fecha y hora estén disponibles para ese Psicólogo y que no exista otra cita activa en el mismo horario.
6. Obtener la tarifa vigente y comprobar que sea numérica y mayor que cero.
7. Calcular el costo total (tarifa × 1 hora) y mostrar al paciente la tarifa y el total en bolivianos antes de registrar el agendamiento; si el Administrador/recepcionista agenda en su nombre, mostrarle también el desglose para informar al paciente.
8. Si falta una tarifa válida, detener el agendamiento e informar el problema.
9. Al aceptar el registro del agendamiento, crear la Cita en estado *pendiente* y, automáticamente, su único Pago vinculado en estado *pendiente*, con la duración, la tarifa aplicada y el total calculado. Esta aceptación no confirma la asistencia mediante CU-11.
10. Guardar la cita, la reserva del horario y el Pago como una sola operación atómica. Si falla cualquiera de sus pasos, revertir la operación completa, conservar la disponibilidad anterior del horario e informar el fallo (RN-034).

### Confirmar cita (CU-11)

1. Comprobar que el actor sea el Paciente titular de la cita o el Administrador/recepcionista.
2. Verificar que la cita esté *pendiente* y que falten **2 horas o más** para su inicio.
3. Cambiar el estado a *confirmada* y guardar quién realizó la acción y cuándo.
4. No cambiar el estado del pago como resultado de la confirmación; el pago se gestiona por separado mediante CU-13.

### Actualizar estados de cita por tiempo (CU-25)

1. Cancelar automáticamente toda cita *pendiente* cuando falten menos de 2 horas para su inicio y liberar el horario.
2. Pasar a *realizada* toda cita *confirmada* cuya hora programada ya finalizó.
3. No modificar el estado de los pagos en ninguno de los dos casos.

### Consultar y editar la tarifa por hora (CU-19 y CU-20)

1. Comprobar que el usuario tenga sesión iniciada con rol Administrador/recepcionista.
2. Mostrar la tarifa por hora actualmente vigente, en bolivianos.
3. Al editarla, validar que el nuevo valor sea numérico y mayor que cero.
4. Guardar la tarifa y usarla para los nuevos agendamientos posteriores al cambio.
5. Conservar los montos ya calculados para citas existentes; una edición no recalcula pagos anteriores.

### Editar fechas y horas disponibles (CU-12)

1. Comprobar que el usuario tenga sesión iniciada con rol Administrador/recepcionista.
2. Consultar los horarios registrados (CU-09).
3. Verificar que los horarios inicien en hora exacta.
4. Si el horario tiene una cita *pendiente* o *confirmada*, bloquear el cambio. Indicar las alternativas permitidas: una cita pendiente puede reprogramarse o cancelarse; una confirmada solo puede cancelarse, siempre respetando los plazos de RN-066. Si no existe una alternativa permitida, mantener el bloqueo.
5. Si no tiene citas activas, guardar el cambio.

### Reprogramar cita (CU-05)

1. Comprobar que el actor sea el Paciente titular o el Administrador/recepcionista.
2. Verificar que la cita esté *pendiente* y que falten **al menos 2 horas** para el inicio original, incluido el límite exacto. Las citas confirmadas no se reprograman.
3. Consultar la disponibilidad y verificar que el nuevo horario comience al menos **24 horas** después del momento de la reprogramación.
4. Comprobar que no exista otra cita activa del mismo Psicólogo en esa fecha y hora.
5. Guardar el cambio de manera consistente; si falla, conservar la cita original.
6. Mantener la cita en estado *pendiente* para que se confirme la asistencia al nuevo horario, conservar su Pago, tarifa y monto originales, y actualizar la disponibilidad de los horarios anterior y nuevo.

### Cancelar cita (CU-06)

1. Comprobar que el actor sea el Paciente titular o el Administrador/recepcionista.
2. Verificar que la cita esté *pendiente* o *confirmada* y que falten **2 horas o más** para su inicio.
3. Cambiar el estado a *cancelada* y liberar el horario.
4. No generar devolución ni modificar el estado del pago.

### Subir el QR de pago (CU-24)

1. Comprobar que el usuario tenga sesión iniciada con rol Administrador/recepcionista.
2. Validar que el archivo sea una imagen JPG o PNG de hasta 5 MB.
3. Guardar la imagen como el QR vigente del consultorio, registrar quién y cuándo la subió y conservar las anteriores.
4. A partir de ese momento, mostrar a los Pacientes únicamente esta última imagen.

### Pagar mediante QR y gestionar el pago (CU-14, CU-22, CU-23, CU-24 y CU-13)

1. Al crear la Cita, el sistema crea automáticamente su Pago asociado, calcula el monto y lo deja *pendiente*.
2. El Paciente consulta el QR único y las instrucciones mediante CU-22. El sistema muestra el monto que corresponde a esa cita.
3. **Pago digital antes de la cita:** el Paciente realiza el abono y envía el comprobante mediante CU-23 (JPG, PNG o PDF, máximo 5 MB). El comprobante queda asociado al Pago y a la Cita.
4. El envío o reenvío autorizado del comprobante no cambia el estado actual del pago: si estaba *pendiente*, sigue *pendiente*; si estaba *en revisión*, sigue *en revisión*. No lo marca como realizado.
5. El Administrador/recepcionista revisa el comprobante y verifica que el abono se refleje en la cuenta del consultorio.
6. Si el abono coincide, marca el pago como *realizado* y el sistema registra quién lo hizo y cuándo.
7. Si el abono no aparece o hay algo irregular, el Administrador/recepcionista deja el pago *en revisión*. Se aclara el día de la cita (antes o después) y, una vez aclarado y verificada la recepción del abono, lo pasa a *realizado*. Mientras tanto, el Paciente puede enviar un nuevo comprobante sin cambiar el estado *en revisión*.
8. **Pago en físico o posterior a la cita:** el Administrador/recepcionista cambia manualmente el estado del pago a *realizado* cuando lo recibe.
9. No hay devoluciones.
10. Confirmar la cita mediante CU-11 es una acción separada y no depende de ninguno de los pasos anteriores.

### Crear o actualizar historial clínico (CU-16 y CU-18)

1. Comprobar que el actor tenga sesión iniciada con rol Psicólogo.
2. Identificar correctamente al paciente y verificar que la relación profesional lo autorice a acceder a ese historial (RN-006). Los criterios para establecer esa relación requieren la definición de PD-01.
3. Crear el historial cuando corresponda o actualizar el historial existente.
4. Impedir el acceso del Administrador/recepcionista al historial clínico y a información clínica privada.
5. Mostrar al Paciente únicamente el resumen clínico autorizado.
6. Registrar cada cambio guardando quién lo realizó y cuándo.

## 6. Decisiones y definiciones pendientes

### 6.1 Decisiones especificadas

Las siguientes decisiones están descritas en las reglas de esta versión. La sección 6.2 distingue las definiciones que todavía faltan y que deben resolverse antes de implementar las operaciones afectadas.

| Tema | Resolución |
|---|---|
| Inicio de sesión del Administrador/recepcionista | Tiene cuenta e inicia sesión; RF02 debe incluir los tres roles (RN-003). |
| Gestión de pacientes | Crear y editar datos de identificación y contacto; desactivar en lugar de eliminar; sin acceso a datos clínicos (RN-009). Los efectos de la desactivación quedan en PD-03. |
| Reportes | Omitidos; fuera de alcance (CU-07). |
| Cambio de disponibilidad con citas existentes | Se bloquea mientras haya una cita pendiente o confirmada. Para una pendiente, primero se reprograma o cancela; para una confirmada, solo se cancela. Se respetan los plazos de RN-066 (RN-015). |
| Estados de la cita | Pendiente, confirmada, cancelada y realizada (RN-019, sección 4). |
| Plazos | Agendar con al menos 24 h de anticipación; confirmar, reprogramar y cancelar manualmente con al menos 2 h, incluyendo el límite exacto; cancelar automáticamente una pendiente al faltar menos de 2 h (RN-028, RN-064 a RN-066). |
| Estados admitidos para reprogramar | Únicamente pendiente. Una cita confirmada no se reprograma; puede cancelarse dentro del plazo permitido (RN-024 y RN-025). |
| Zona horaria y horarios | America/La_Paz (UTC-4); horarios en hora exacta (RN-076). |
| Estados del pago | Pendiente, en revisión y realizado; los cambios de estado corresponden al administrador. Las transiciones descritas están en la sección 4.5; las correcciones no definidas, en PD-04. |
| Comprobantes | JPG, PNG o PDF de hasta 5 MB; se permite reenviar mientras el pago está en revisión, conservando ese estado; se conservan permanentemente (RN-037 y RN-041). Otros archivos adicionales se definen en PD-05. |
| QR | Uno solo, subido por el administrador; se muestra el último. JPG o PNG de hasta 5 MB; se conservan las imágenes anteriores (RN-075). |
| Pagos | Pago único por el total, sin pagos parciales ni devoluciones (RN-073 y RN-074). |
| Alta de cita y pago | Se guardan juntos la cita, la reserva del horario y su Pago; cualquier fallo revierte toda la operación (RN-034). |
| Tarifa | Única para todo el consultorio; en bolivianos con dos decimales; cita de 1 hora sin fracciones; la reprogramación conserva el precio (RN-058 a RN-062). |
| Historial clínico | El Psicólogo administra el historial de sus pacientes; el Paciente solo consulta el resumen autorizado; el administrador no tiene acceso clínico. La relación profesional y la autorización del resumen se completan en PD-01 y PD-02. |

Criterios operativos de esta versión:

- Las 24 horas de anticipación aplican también cuando agenda el Administrador/recepcionista y al elegir un nuevo horario al reprogramar. Se calculan desde el momento de la operación correspondiente.
- Reprogramar solo es posible para citas pendientes; cancelar manualmente es posible para citas pendientes o confirmadas. Ambas operaciones requieren al menos 2 horas antes del inicio original, sin excepción para el administrador.
- Hay una sola tarifa para todo el consultorio y cada cita tiene un único pago por el total.
- Una cita reprogramada permanece *pendiente* y su asistencia debe confirmarse para el nuevo horario.
- Una cita *confirmada* pasa a *realizada* automáticamente al terminar su hora. Ese estado no acredita asistencia efectiva; no existe un estado separado de inasistencia.
- Un comprobante adjuntado a un pago *pendiente* lo mantiene *pendiente*. El reenvío autorizado mientras está *en revisión* lo mantiene *en revisión*.
- Si una cita se cancela, el pago asociado conserva su estado y el Administrador/recepcionista puede seguir gestionándolo.

### 6.2 Definiciones pendientes

Estos puntos identifican decisiones de negocio que aún no están especificadas; no constituyen nuevos permisos ni comportamientos aprobados.

| Código | Tema | Definición necesaria |
|---|---|---|
| PD-01 | Relación entre psicólogo y paciente | Definir quién establece y retira la relación, cuándo habilita acceso al historial y qué ocurre con el acceso histórico al terminar o cambiar la relación. |
| PD-02 | Autorización del resumen clínico | Definir quién autoriza su publicación, qué información puede mostrarse y cómo se actualiza o retira esa autorización. |
| PD-03 | Desactivación y reactivación del paciente | Definir los efectos sobre el inicio de sesión y las sesiones abiertas, nuevos agendamientos, citas existentes, consulta o gestión de pagos y eventual reactivación. |
| PD-04 | Corrección de estados del pago | Definir si un pago realizado puede volver a otro estado y si uno en revisión puede volver a pendiente, junto con sus condiciones y la trazabilidad de la corrección. |
| PD-05 | Comprobantes adicionales | Definir si se admiten nuevos comprobantes cuando ya existe uno y el pago sigue pendiente, y si se admiten cuando el pago está realizado. El primer envío y el reenvío en revisión ya están descritos. |

## 7. Catálogo completo de casos de uso (CU)

| Código | Caso de uso | Actor(es) |
|---|---|---|
| CU-01 | Crear cuenta | Paciente; Administrador/recepcionista |
| CU-02 | Iniciar sesión | Paciente; Psicólogo; Administrador/recepcionista |
| CU-03 | Agendar cita | Paciente; Administrador/recepcionista |
| CU-04 | Consultar historial de citas | Paciente; Psicólogo; Administrador/recepcionista |
| CU-05 | Reprogramar cita | Paciente; Administrador/recepcionista |
| CU-06 | Cancelar cita | Paciente; Administrador/recepcionista |
| CU-07 | ~~Generar reportes~~ **(Omitido: fuera de alcance)** | — |
| CU-08 | Gestionar pacientes | Administrador/recepcionista |
| CU-09 | Consultar fechas y horas disponibles | Paciente; Psicólogo; Administrador/recepcionista |
| CU-10 | Consultar información de pacientes | Psicólogo |
| CU-11 | Confirmar cita | Paciente titular; Administrador/recepcionista |
| CU-12 | Editar fechas y horas disponibles | Administrador/recepcionista |
| CU-13 | Verificar comprobante y gestionar el estado del pago (pendiente, en revisión, realizado) | Administrador/recepcionista (único autorizado) |
| CU-14 | Crear automáticamente el registro de pago asociado a la cita | Sistema (automático como parte de CU-03) |
| CU-15 | Consultar resumen clínico | Paciente |
| CU-16 | Crear historial clínico | Psicólogo |
| CU-17 | Consultar historial clínico | Psicólogo |
| CU-18 | Actualizar historial clínico | Psicólogo |
| CU-19 | Consultar tarifa por hora | Administrador/recepcionista |
| CU-20 | Editar tarifa por hora | Administrador/recepcionista |
| CU-21 | Calcular monto total de la cita | Sistema (automático como parte de CU-03) |
| CU-22 | Consultar QR e instrucciones de pago | Paciente titular |
| CU-23 | Enviar comprobante de pago | Paciente titular |
| CU-24 | Subir / actualizar la imagen del QR de pago | Administrador/recepcionista |
| CU-25 | Actualizar automáticamente estados de cita por tiempo (cancelar pendientes sin confirmar y marcar realizadas) | Sistema (automático) |

**Regla para CU-11 y CU-13:** el Paciente titular o el Administrador/recepcionista pueden confirmar una cita pendiente con al menos 2 horas de anticipación, incluido el límite exacto. La gestión del estado del pago corresponde exclusivamente al Administrador/recepcionista y puede hacerse antes o después de la cita. Confirmar la cita y validar el pago son acciones independientes: la cita puede estar confirmada con el pago pendiente.

### Relaciones entre casos de uso actualizadas

| Relación | Descripción |
|---|---|
| CU-03 `<<include>>` CU-09 | Para agendar se debe consultar y verificar la disponibilidad. |
| CU-03 `<<include>>` CU-21 | El sistema calcula automáticamente el costo según la tarifa por hora (duración fija de 1 hora). |
| CU-03 `<<include>>` CU-14 | Al registrar la cita, el sistema crea automáticamente su registro de pago asociado. |
| CU-05 `<<include>>` CU-09 | Para reprogramar se debe consultar y verificar el nuevo horario disponible. |
| CU-12 `<<include>>` CU-09 | Antes de editar la disponibilidad, el Administrador/recepcionista consulta los horarios registrados. |
| CU-05 `<<extend>>` CU-04 | Después de consultar el historial de citas, se puede optar por reprogramar una cita. |
| CU-06 `<<extend>>` CU-04 | Después de consultar el historial de citas, se puede optar por cancelar una cita. |
| CU-11 `<<extend>>` CU-04 | Tras consultar una cita, el Paciente titular o el Administrador/recepcionista puede confirmarla; la acción no cambia el estado del pago. |
| CU-23 `<<extend>>` CU-22 | Después de consultar el QR y realizar el abono, el Paciente puede enviar el comprobante. |
| CU-18 `<<extend>>` CU-17 | El Psicólogo puede actualizar el historial después de consultarlo; la consulta no obliga a actualizarlo. |

**Flujo de la cita:** CU-03 Agendar (con al menos 24 h de anticipación, estado *pendiente*) → CU-11 Confirmar asistencia (con al menos 2 h de anticipación) → *confirmada* → *realizada* al terminar la hora (CU-25). Si sigue pendiente cuando faltan menos de 2 h, CU-25 la cancela automáticamente. Reprogramar (CU-05) solo se permite para citas pendientes y cancelar (CU-06), para pendientes o confirmadas; ambas acciones requieren al menos 2 h antes del inicio original. La reprogramación conserva el estado pendiente, el Pago y el precio, y exige un nuevo horario situado al menos 24 h después de la operación.

**Flujo del pago:** CU-03 Agendar cita → CU-21 Calcular monto → CU-14 Crear automáticamente el Pago (*pendiente*) → CU-22 Mostrar el QR único (cargado mediante CU-24) → CU-23 Recibir comprobante → CU-13 El Administrador/recepcionista verifica el abono y marca el pago como *realizado*, o lo deja *en revisión* si hay irregularidades. Si el pago es en físico o posterior a la cita, el Administrador/recepcionista lo marca directamente como *realizado* en CU-13. El comprobante enviado no se considera validación.

**Relación clínica:** CU-10, CU-16, CU-17 y CU-18 corresponden a la gestión profesional de información clínica. CU-15 permite al Paciente consultar solo el resumen clínico habilitado, no el historial completo.
