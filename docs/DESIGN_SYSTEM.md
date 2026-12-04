# Sistema visual propuesto: Consultorio

Propuesta de interfaz, no identidad de marca definitiva. La lógica y los permisos existentes siguen siendo autoridad; el diseño no concede acceso.

## Dirección

Una herramienta de atención tranquila y clara: navegación reconocible, contenido prioritario y superficies sin decoración clínica ni estadísticas inventadas. No se usan testimonios, datos de ejemplo ni elementos que sugieran actividad que no exista.

### Fundamentos

| Token | Valor propuesto | Uso |
|---|---|---|
| Primario | `#0D9488` | Acentos e identificación visual; no usar texto blanco pequeño encima sin verificar contraste |
| Primario oscuro | `#0F766E` | Botones con texto blanco y enlaces |
| Secundario | `#134E4A` | Títulos y navegación activa |
| Fondo | `#F8FAFC` | Fondo general |
| Superficie | `#FFFFFF` | Formularios y contenido |
| Texto | `#1E293B` | Texto principal |
| Texto secundario | `#475569` | Ayuda y metadatos |
| Borde | `#CBD5E1` | Separación y contornos de controles |

Tipografía Manrope, con fuentes del sistema como respaldo. Escala adaptable: texto base 16 px; metadatos al menos 12 px; títulos de página aproximadamente 28–36 px. Espaciado basado en 4, 8, 12, 16, 24, 32 y 48 px; radios de 8–16 px. Bordes suaves, sin gradientes decorativos y con sombras discretas solo cuando aporten jerarquía.

## Estructura

```text
Escritorio
┌───────────────┬────────────────────────────────────┐
│ Consultorio   │ Contexto               Cuenta      │
│ Navegación    ├────────────────────────────────────┤
│ según rol     │ Título y explicación               │
│               │ Contenido y acciones existentes    │
└───────────────┴────────────────────────────────────┘

Móvil: marca + navegación desplazable por teclado y tacto;
       después cabecera y contenido en una columna.
```

El administrador ve tareas administrativas; el psicólogo, agenda e información clínica autorizada; el paciente, sus citas, pagos y resúmenes autorizados. Son variantes del mismo sistema, no nuevos permisos. RLS y RPC siguen siendo la barrera de seguridad.

## Componentes y accesibilidad

- Botones con texto explícito, foco visible, estado deshabilitado y tamaño táctil suficiente. Los iconos son complementarios; nunca son la única señal.
- Campos con etiquetas persistentes, ayuda y errores asociados; conservar entradas ante errores. No sustituir controles nativos por calendarios o diálogos que no se hayan probado con teclado y lectores de pantalla.
- Estados de carga, error y vacío sin datos de ejemplo. Mensajes de éxito solo tras confirmación real.
- Contraste objetivo WCAG 2.2 AA: texto normal al menos 4,5:1 y controles significativos 3:1. Orden lógico, navegación por teclado, enlace para saltar al contenido, objetivos táctiles y soporte de movimiento reducido.
- Fechas y horas existentes en `America/La_Paz`; importes en BOB con formato local. No cambiar cálculos ni plazos desde el diseño.
- Iconos Lucide React previstos para una etapa posterior: la dependencia no está instalada y `AGENTS.md` prohíbe instalar bibliotecas sin autorización; no sustituirla por una dependencia distinta.

## Plan incremental

1. **Fundamentos y marco:** tokens semánticos, tipografía, superficies, botones, foco, navegación accesible y adaptación móvil; conservar rutas y fronteras RSC actuales.
2. **Autenticación y perfil:** jerarquía, formularios, mensajes y estados, sin alterar Auth.
3. **Personas y disponibilidad:** tarjetas, filtros y formularios existentes, sin inventar pacientes ni horarios.
4. **Citas y agenda:** priorizar horario, profesional, estado y acciones permitidas; preservar confirmaciones y reglas de plazo.
5. **Tarifa, pagos, QR y comprobantes:** mostrar estados e importes claramente; conservar flujo real de Storage y sus limitaciones.
6. **Clínica y resúmenes:** legibilidad y privacidad; no habilitar acciones afectadas por PD-01/PD-02 ni mostrar información a roles no autorizados.
7. **Verificación:** build tras cada etapa, pruebas disponibles y revisión manual en distintas resoluciones, con teclado y lector de pantalla. Contraste y cumplimiento WCAG deben comprobarse en la interfaz real; una compilación no los certifica.

## Diagnóstico inicial

- La aplicación usa RSC mediante `@vitejs/plugin-rsc`, pero el portal interactivo es una frontera cliente amplia. No trasladar datos clínicos a props de servidor ni alterar el aislamiento de sesión por motivos visuales.
- La navegación móvil es horizontal y no comunica semánticamente la vista activa; algunos controles y textos son pequeños.
- Existen numerosos colores y tamaños locales, pocos componentes UI compartidos y contraste insuficiente en algunos textos secundarios.
- Hay estados de carga y error ya implementados, pero no son uniformes; algunos formularios necesitan errores ligados al campo y gestión de foco.
- El backend desplegado, RLS y Storage no están verificados. La comprobación de buckets puede requerir permisos que la migración local no garantiza. Este rediseño no cambia esa situación.
- No hay scripts de lint, typecheck ni pruebas en `package.json`; la verificación de accesibilidad y regresión funcional requiere infraestructura y sesiones de prueba.
