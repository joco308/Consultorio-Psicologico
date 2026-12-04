-- ESQUEMA COMPLETO DEL CONSULTORIO (referencia para agentes de desarrollo).
-- Reconstrucción del SQL original + correcciones acordadas + migración backend_supabase.sql.
-- NO ejecutar sobre el proyecto existente. Solo para referencia o instalación en un Supabase vacío.
-- No es un dump de la instancia remota: no contiene datos, secretos ni objetos gestionados de Auth/Storage.
-- Requiere Supabase con auth.users, storage.objects, roles anon/authenticated y pg_cron disponibles.
-- La Edge Function crear-paciente se conserva por separado. PD-01 a PD-05 siguen restringidas.
-- No ejecutar esta referencia y la migración de actualización juntas sobre una misma base.
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL search_path = public, pg_catalog;
-- Definiciones base reconstruidas del SQL original y las correcciones acordadas.
CREATE TABLE public.roles (
 id serial PRIMARY KEY, nombre varchar(25) NOT NULL UNIQUE
);
CREATE TABLE public.usuarios (
 id serial PRIMARY KEY, auth_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
 rol_id int NOT NULL REFERENCES public.roles(id), nombres varchar(100) NOT NULL,
 apellidos varchar(100) NOT NULL, ci varchar(30) UNIQUE, telefono varchar(20),
 activo boolean NOT NULL DEFAULT true, creado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE public.pacientes (
 id serial PRIMARY KEY, usuario_id int NOT NULL UNIQUE REFERENCES public.usuarios(id),
 fecha_nacimiento date NOT NULL CHECK(fecha_nacimiento <= CURRENT_DATE), direccion text
);
CREATE TABLE public.psicologos (
 id serial PRIMARY KEY, usuario_id int NOT NULL UNIQUE REFERENCES public.usuarios(id),
 numero_licencia varchar(50) NOT NULL UNIQUE, especialidad varchar(150)
);
CREATE TABLE public.disponibilidades (
 id serial PRIMARY KEY, psicologo_id int NOT NULL REFERENCES public.psicologos(id),
 inicio timestamptz NOT NULL, fin timestamptz NOT NULL, habilitada boolean NOT NULL DEFAULT true,
 CHECK(fin > inicio)
);
CREATE TABLE public.estados (
 id serial PRIMARY KEY, estado varchar(255) NOT NULL UNIQUE
);
CREATE TABLE public.citas (
 id serial PRIMARY KEY, paciente_id int NOT NULL REFERENCES public.pacientes(id),
 disponibilidad_id int NOT NULL REFERENCES public.disponibilidades(id),
 psicologo_id int NOT NULL REFERENCES public.psicologos(id), inicio timestamptz NOT NULL,
 fin timestamptz NOT NULL, estado int NOT NULL REFERENCES public.estados(id),
 costo numeric(12,2) NOT NULL CHECK(costo > 0), moneda char(3) NOT NULL DEFAULT 'BOB',
 creado_por int NOT NULL REFERENCES public.usuarios(id), motivo_cancelacion text,
 creado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(fin > inicio)
);
CREATE TABLE public.pagos (
 id serial PRIMARY KEY, cita_id int NOT NULL UNIQUE REFERENCES public.citas(id),
 monto numeric(12,2) NOT NULL CHECK(monto > 0), metodo varchar(20) NOT NULL,
 referencia varchar(150), comprobante_uri text, estado int NOT NULL REFERENCES public.estados(id),
 registrado_por int NOT NULL REFERENCES public.usuarios(id), validado_por int REFERENCES public.usuarios(id),
 registrado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP, validado_en timestamptz,
 CHECK(validado_en IS NULL OR validado_en >= registrado_en)
);
CREATE TABLE public.historiales_clinicos (
 id serial PRIMARY KEY, paciente_id int NOT NULL UNIQUE REFERENCES public.pacientes(id),
 creado_por int NOT NULL REFERENCES public.psicologos(id), antecedentes text,
 creado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE public.sesiones (
 id serial PRIMARY KEY, historial_id int NOT NULL REFERENCES public.historiales_clinicos(id),
 paciente_id int NOT NULL REFERENCES public.pacientes(id), psicologo_id int NOT NULL REFERENCES public.psicologos(id),
 cita_id int NOT NULL UNIQUE REFERENCES public.citas(id), observaciones_privadas text NOT NULL,
 creado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE public.diagnosticos (
 id serial PRIMARY KEY, sesion_id int NOT NULL REFERENCES public.sesiones(id), codigo varchar(30), descripcion text NOT NULL
);
CREATE TABLE public.indicaciones (
 id serial PRIMARY KEY, sesion_id int NOT NULL REFERENCES public.sesiones(id), descripcion text NOT NULL
);
CREATE TABLE public.resumenes_clinicos (
 id serial PRIMARY KEY, sesion_id int NOT NULL UNIQUE REFERENCES public.sesiones(id),
 contenido text NOT NULL, publicado boolean NOT NULL DEFAULT false, actualizado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE public.auditoria (
 id serial PRIMARY KEY, tabla text NOT NULL, registro_id bigint NOT NULL, operacion text NOT NULL,
 usuario_aplicacion int NOT NULL REFERENCES public.usuarios(id), usuario_bd text NOT NULL,
 fecha timestamptz NOT NULL, anterior text, nuevo text
);

-- A partir de aquí: migración de actualización original, conservada íntegramente.
CREATE SCHEMA IF NOT EXISTS rls_privado;
REVOKE ALL ON SCHEMA rls_privado FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA rls_privado TO authenticated;

-- Compatibilidad si aún no se ejecutó el bloque de QR/comprobantes anterior.
CREATE TABLE IF NOT EXISTS public.qr_pagos (
 id serial PRIMARY KEY,nombre varchar(100) NOT NULL,imagen_uri text NOT NULL,descripcion text,
 activo boolean NOT NULL DEFAULT true,creado_por int NOT NULL REFERENCES public.usuarios(id),creado_en timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.comprobantes (
 id serial PRIMARY KEY,archivo_uri text NOT NULL UNIQUE,subido_por int NOT NULL REFERENCES public.usuarios(id),creado_en timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.pagos ADD COLUMN IF NOT EXISTS comprobante int UNIQUE REFERENCES public.comprobantes(id) ON DELETE SET NULL;
ALTER TABLE public.pagos ADD COLUMN IF NOT EXISTS qr_pago_id int REFERENCES public.qr_pagos(id) ON DELETE RESTRICT;
-- Evitar actividad concurrente durante la migración de datos y permisos.
LOCK TABLE public.roles, public.usuarios, public.pacientes, public.psicologos,
 public.disponibilidades, public.estados, public.citas, public.pagos,
 public.historiales_clinicos, public.sesiones, public.diagnosticos, public.indicaciones,
 public.resumenes_clinicos, public.auditoria, public.qr_pagos, public.comprobantes IN ACCESS EXCLUSIVE MODE;

-- Preflight: no reinterpretar datos históricos ambiguos ni destruir evidencia.
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='citas' AND column_name IN ('inicio','fin') AND data_type <> 'timestamp with time zone') THEN
  RAISE EXCEPTION 'Migrar citas a TIMESTAMPTZ con fechas reales antes de continuar'; END IF;
 IF EXISTS (SELECT 1 FROM public.roles GROUP BY lower(nombre) HAVING count(*)>1) THEN RAISE EXCEPTION 'Roles duplicados por mayúsculas'; END IF;
 IF EXISTS (SELECT 1 FROM public.estados GROUP BY lower(estado) HAVING count(*)>1) THEN RAISE EXCEPTION 'Estados duplicados por mayúsculas'; END IF;
 IF EXISTS (SELECT 1 FROM public.usuarios WHERE auth_user_id IS NULL) THEN RAISE EXCEPTION 'Usuarios sin identidad Auth'; END IF;
 IF EXISTS (SELECT 1 FROM public.citas c JOIN public.estados e ON e.id=c.estado WHERE lower(e.estado) NOT IN ('agendado','reprogramado','pendiente','confirmada','cancelado','cancelada','finalizado','realizada')) THEN RAISE EXCEPTION 'Estado histórico de cita desconocido'; END IF;
 IF EXISTS (SELECT 1 FROM public.pagos p JOIN public.estados e ON e.id=p.estado WHERE lower(e.estado) NOT IN ('pendiente','en revisión','realizado')) THEN RAISE EXCEPTION 'Estado histórico de pago desconocido'; END IF;
 IF EXISTS (SELECT 1 FROM public.citas c WHERE c.fin-c.inicio<>interval '1 hour' OR date_trunc('hour',c.inicio AT TIME ZONE 'America/La_Paz')<>c.inicio AT TIME ZONE 'America/La_Paz' OR c.costo<=0 OR c.moneda<>'BOB') THEN RAISE EXCEPTION 'Citas históricas incompatibles con duración/hora/moneda/costo; revisar'; END IF;
 IF EXISTS (SELECT 1 FROM public.pagos p JOIN public.citas c ON c.id=p.cita_id WHERE p.monto<>c.costo) THEN RAISE EXCEPTION 'Monto histórico distinto del costo; revisar'; END IF;
 IF EXISTS (SELECT 1 FROM public.pagos WHERE comprobante_uri IS NOT NULL AND btrim(comprobante_uri)<>'' AND comprobante IS NULL) THEN RAISE EXCEPTION 'Migrar comprobante_uri legado a comprobantes y enlazarlo antes de continuar'; END IF;
 IF EXISTS (SELECT 1 FROM public.pagos p JOIN public.comprobantes b ON b.id=p.comprobante JOIN public.citas c ON c.id=p.cita_id JOIN public.pacientes pa ON pa.id=c.paciente_id WHERE b.subido_por<>pa.usuario_id) THEN RAISE EXCEPTION 'Comprobante histórico con propietario incoherente'; END IF;
 IF EXISTS (SELECT 1 FROM public.qr_pagos q WHERE NOT EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id='qr-pagos' AND o.name=q.imagen_uri)) THEN RAISE EXCEPTION 'QR histórico fuera del bucket privado qr-pagos; migrar archivo/ruta primero'; END IF;
 IF EXISTS (SELECT 1 FROM public.pagos p JOIN public.comprobantes b ON b.id=p.comprobante WHERE NOT EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id='comprobantes' AND o.name=b.archivo_uri)) THEN RAISE EXCEPTION 'Comprobante histórico fuera del bucket privado comprobantes; migrar archivo/ruta primero'; END IF;
 IF EXISTS (SELECT 1 FROM public.citas c JOIN public.disponibilidades d ON d.id=c.disponibilidad_id JOIN public.estados e ON e.id=c.estado WHERE lower(e.estado) IN ('agendado','reprogramado','pendiente','confirmada') AND (c.psicologo_id<>d.psicologo_id OR NOT d.habilitada OR c.inicio<d.inicio OR c.fin>d.fin)) THEN RAISE EXCEPTION 'Cita activa fuera de disponibilidad'; END IF;
END $$;

-- Quitar políticas antiguas de las tablas de este sistema (no de otras aplicaciones).
DO $$ DECLARE t text; p record; BEGIN
 FOREACH t IN ARRAY ARRAY['roles','usuarios','pacientes','psicologos','disponibilidades','estados','citas','pagos','historiales_clinicos','sesiones','diagnosticos','indicaciones','resumenes_clinicos','auditoria','qr_pagos','comprobantes'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated',t);
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=t LOOP
   EXECUTE format('DROP POLICY %I ON public.%I',p.policyname,t);
  END LOOP;
  -- Retirar también GRANT antiguos a nivel de columna.
  FOR p IN SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=t LOOP
   EXECUTE format('REVOKE ALL (%I) ON public.%I FROM PUBLIC, anon, authenticated',p.column_name,t);
  END LOOP;
 END LOOP;
END $$;
-- No borrar triggers ajenos. Retirar únicamente los conocidos del diseño anterior.
DROP TRIGGER IF EXISTS trg_proteger_usuario ON public.usuarios;
DROP TRIGGER IF EXISTS trg_proteger_paciente ON public.pacientes;
DROP TRIGGER IF EXISTS trg_proteger_psicologo ON public.psicologos;
DROP TRIGGER IF EXISTS trg_proteger_cita ON public.citas;
DROP TRIGGER IF EXISTS trg_proteger_pago ON public.pagos;
DROP TRIGGER IF EXISTS trg_proteger_comprobante ON public.pagos;
DROP TRIGGER IF EXISTS trg_proteger_historial ON public.historiales_clinicos;
DROP TRIGGER IF EXISTS trg_proteger_sesion ON public.sesiones;

INSERT INTO public.roles(nombre) SELECT n FROM unnest(ARRAY['Administrador','Psicologo','Paciente']) n WHERE NOT EXISTS(SELECT 1 FROM public.roles r WHERE lower(r.nombre)=lower(n));
INSERT INTO public.estados(estado) SELECT n FROM unnest(ARRAY['pendiente','confirmada','cancelada','realizada','en revisión','realizado']) n WHERE NOT EXISTS(SELECT 1 FROM public.estados e WHERE lower(e.estado)=n);

-- Catálogo compartido, con discriminación por dominio mediante CHECK de IDs.
-- Se conservan IDs existentes; no se eliminan estados históricos.
CREATE OR REPLACE FUNCTION rls_privado.estado_id(p_nombre text) RETURNS int
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT id FROM public.estados WHERE lower(estado)=lower(p_nombre) $$;
CREATE OR REPLACE FUNCTION rls_privado.nombre_estado(p_estado_id int) RETURNS text
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT lower(estado) FROM public.estados WHERE id=p_estado_id $$;

-- Auditoría minimizada: actor NULL cuando no existe identidad de aplicación (sistema/operador).
ALTER TABLE public.auditoria ALTER COLUMN usuario_aplicacion DROP NOT NULL;
ALTER TABLE public.auditoria ADD COLUMN IF NOT EXISTS actor_tipo text NOT NULL DEFAULT 'legado';
ALTER TABLE public.auditoria ADD COLUMN IF NOT EXISTS estado_anterior text;
ALTER TABLE public.auditoria ADD COLUMN IF NOT EXISTS estado_nuevo text;
-- Conservar el registro histórico; retirar de la API los snapshots antiguos no minimizados.
CREATE OR REPLACE FUNCTION rls_privado.registrar_auditoria() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u int; a text; anterior_seguro text; nuevo_seguro text; registro bigint;
BEGIN
 SELECT id INTO u FROM public.usuarios WHERE auth_user_id=auth.uid();
 a:=CASE WHEN u IS NOT NULL THEN 'usuario' WHEN current_setting('consultorio.actor_sistema',true)='cron' THEN 'sistema' ELSE 'sistema_o_operador' END;
 IF TG_OP<>'INSERT' THEN
  registro:=OLD.id;
  IF TG_TABLE_NAME IN ('citas','pagos') THEN anterior_seguro:=jsonb_build_object('estado',rls_privado.nombre_estado((to_jsonb(OLD)->>'estado')::int))::text; END IF;
 END IF;
 IF TG_OP<>'DELETE' THEN
  registro:=NEW.id;
  IF TG_TABLE_NAME IN ('citas','pagos') THEN nuevo_seguro:=jsonb_build_object('estado',rls_privado.nombre_estado((to_jsonb(NEW)->>'estado')::int))::text; END IF;
 END IF;
 INSERT INTO public.auditoria(tabla,registro_id,operacion,usuario_aplicacion,usuario_bd,fecha,anterior,nuevo,actor_tipo,estado_anterior,estado_nuevo)
 VALUES(TG_TABLE_NAME,registro,TG_OP,u,coalesce(auth.role(),session_user::text),clock_timestamp(),anterior_seguro,nuevo_seguro,a,anterior_seguro::jsonb->>'estado',nuevo_seguro::jsonb->>'estado');
 RETURN NULL;
END $$;
-- Instalar antes del mapeo para registrar migración y altas automáticas.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['roles','usuarios','pacientes','psicologos','disponibilidades','estados','citas','pagos','historiales_clinicos','sesiones','diagnosticos','indicaciones','resumenes_clinicos','qr_pagos','comprobantes'] LOOP
  EXECUTE format('DROP TRIGGER IF EXISTS trg_auditoria ON public.%I',t);
  EXECUTE format('CREATE TRIGGER trg_auditoria AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION rls_privado.registrar_auditoria()',t);
 END LOOP;
END $$;
-- Decisión de migración: agendado/reprogramado -> pendiente; cancelado -> cancelada; finalizado -> realizada.
UPDATE public.citas SET estado=rls_privado.estado_id(CASE rls_privado.nombre_estado(estado) WHEN 'agendado' THEN 'pendiente' WHEN 'reprogramado' THEN 'pendiente' WHEN 'cancelado' THEN 'cancelada' ELSE 'realizada' END)
 WHERE rls_privado.nombre_estado(estado) IN ('agendado','reprogramado','cancelado','finalizado');
ALTER TABLE public.usuarios ALTER COLUMN auth_user_id SET NOT NULL;
-- Sustituir FK de Auth para impedir borrados en cascada de perfiles clínicos.
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='public.usuarios'::regclass AND contype='f' AND confrelid='auth.users'::regclass LOOP
  EXECUTE format('ALTER TABLE public.usuarios DROP CONSTRAINT %I',r.conname);
 END LOOP;
END $$;
ALTER TABLE public.usuarios ADD CONSTRAINT usuarios_auth_restrict_fk FOREIGN KEY(auth_user_id) REFERENCES auth.users(id) ON DELETE RESTRICT;
ALTER TABLE public.citas ADD COLUMN IF NOT EXISTS actualizado_en timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.pagos ALTER COLUMN metodo DROP NOT NULL;
ALTER TABLE public.pagos ADD COLUMN IF NOT EXISTS duracion_minutos int;
ALTER TABLE public.pagos ADD COLUMN IF NOT EXISTS tarifa_aplicada numeric(12,2);
-- Snapshot histórico inferido del costo de cita (duración verificada = 1 h).
UPDATE public.pagos p SET duracion_minutos=60,tarifa_aplicada=c.costo FROM public.citas c WHERE c.id=p.cita_id AND (p.duracion_minutos IS NULL OR p.tarifa_aplicada IS NULL);
-- Reparar citas sin pago con monto histórico y estado pendiente, sin afirmar cobro.
INSERT INTO public.pagos(cita_id,monto,metodo,estado,registrado_por,registrado_en,duracion_minutos,tarifa_aplicada)
 SELECT c.id,c.costo,NULL,rls_privado.estado_id('pendiente'),c.creado_por,c.creado_en,60,c.costo FROM public.citas c WHERE NOT EXISTS(SELECT 1 FROM public.pagos p WHERE p.cita_id=c.id);
CREATE UNIQUE INDEX IF NOT EXISTS pagos_rn_cita_unique ON public.pagos(cita_id);
ALTER TABLE public.pagos ALTER COLUMN duracion_minutos SET NOT NULL, ALTER COLUMN tarifa_aplicada SET NOT NULL;
ALTER TABLE public.comprobantes ADD COLUMN IF NOT EXISTS pago_id int REFERENCES public.pagos(id) ON DELETE RESTRICT;
UPDATE public.comprobantes b SET pago_id=p.id FROM public.pagos p WHERE p.comprobante=b.id AND b.pago_id IS NULL;
-- Los comprobantes legados sin asociación se conservan, pero quedan fuera de la API.
ALTER TABLE public.citas DROP CONSTRAINT IF EXISTS citas_rn_horario;
ALTER TABLE public.citas ADD CONSTRAINT citas_rn_horario CHECK(fin-inicio=interval '1 hour' AND date_trunc('hour',inicio AT TIME ZONE 'America/La_Paz')=inicio AT TIME ZONE 'America/La_Paz' AND costo>0 AND costo::text NOT IN ('NaN','Infinity','-Infinity') AND moneda='BOB');
ALTER TABLE public.pagos DROP CONSTRAINT IF EXISTS pagos_rn_snapshot;
ALTER TABLE public.pagos ADD CONSTRAINT pagos_rn_snapshot CHECK(duracion_minutos=60 AND tarifa_aplicada>0 AND tarifa_aplicada::text NOT IN ('NaN','Infinity','-Infinity') AND monto=tarifa_aplicada AND (validado_en IS NULL OR validado_en>=registrado_en));
ALTER TABLE public.disponibilidades DROP CONSTRAINT IF EXISTS disponibilidad_rn_horario;
ALTER TABLE public.disponibilidades ADD CONSTRAINT disponibilidad_rn_horario CHECK(fin>inicio AND date_trunc('hour',inicio AT TIME ZONE 'America/La_Paz')=inicio AT TIME ZONE 'America/La_Paz' AND date_trunc('hour',fin AT TIME ZONE 'America/La_Paz')=fin AT TIME ZONE 'America/La_Paz');
DO $$ DECLARE p int:=rls_privado.estado_id('pendiente'); c int:=rls_privado.estado_id('confirmada'); x int:=rls_privado.estado_id('cancelada'); r int:=rls_privado.estado_id('realizada'); v int:=rls_privado.estado_id('en revisión'); z int:=rls_privado.estado_id('realizado'); BEGIN
 ALTER TABLE public.citas DROP CONSTRAINT IF EXISTS citas_rn_estado;
 ALTER TABLE public.pagos DROP CONSTRAINT IF EXISTS pagos_rn_estado;
 EXECUTE format('ALTER TABLE public.citas ADD CONSTRAINT citas_rn_estado CHECK(estado IN (%s,%s,%s,%s))',p,c,x,r);
 EXECUTE format('ALTER TABLE public.pagos ADD CONSTRAINT pagos_rn_estado CHECK(estado IN (%s,%s,%s))',p,v,z);
 DROP INDEX IF EXISTS public.citas_rn_slot_activo;
 -- Como todas las citas empiezan en hora exacta y duran una hora, un índice único impide solapamiento.
 EXECUTE format('CREATE UNIQUE INDEX citas_rn_slot_activo ON public.citas(psicologo_id,inicio) WHERE estado IN (%s,%s)',p,c);
END $$;
CREATE INDEX IF NOT EXISTS citas_rn_paciente_idx ON public.citas(paciente_id,inicio);
CREATE INDEX IF NOT EXISTS citas_rn_disponibilidad_idx ON public.citas(disponibilidad_id);
CREATE INDEX IF NOT EXISTS comprobantes_rn_pago_idx ON public.comprobantes(pago_id,id);
CREATE INDEX IF NOT EXISTS disponibilidades_rn_psicologo_idx ON public.disponibilidades(psicologo_id,inicio);
-- FK compuesta: el puntero al último comprobante no puede apuntar a otro pago.
ALTER TABLE public.pagos DROP CONSTRAINT IF EXISTS pagos_rn_comprobante_fk;
ALTER TABLE public.comprobantes DROP CONSTRAINT IF EXISTS comprobantes_rn_id_pago_unique;
ALTER TABLE public.comprobantes ADD CONSTRAINT comprobantes_rn_id_pago_unique UNIQUE(id,pago_id);
ALTER TABLE public.pagos ADD CONSTRAINT pagos_rn_comprobante_fk FOREIGN KEY(comprobante,id) REFERENCES public.comprobantes(id,pago_id);

-- Defensa adicional: incluso una escritura privilegiada debe mantener un pago por cita.
-- Se comprueba al COMMIT, después de la creación conjunta de las dos filas.
CREATE OR REPLACE FUNCTION rls_privado.verificar_pago_cita() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE k int; ids int[];
BEGIN
 IF TG_TABLE_NAME='citas' THEN
  IF TG_OP='INSERT' THEN ids:=ARRAY[NEW.id]; ELSIF TG_OP='DELETE' THEN ids:=ARRAY[OLD.id]; ELSE ids:=ARRAY[OLD.id,NEW.id]; END IF;
 ELSE
  IF TG_OP='INSERT' THEN ids:=ARRAY[NEW.cita_id]; ELSIF TG_OP='DELETE' THEN ids:=ARRAY[OLD.cita_id]; ELSE ids:=ARRAY[OLD.cita_id,NEW.cita_id]; END IF;
 END IF;
 FOREACH k IN ARRAY ids LOOP
  IF EXISTS(SELECT 1 FROM public.citas c WHERE c.id=k AND NOT EXISTS(SELECT 1 FROM public.pagos p WHERE p.cita_id=c.id AND p.monto=c.costo AND p.tarifa_aplicada=c.costo AND p.duracion_minutos=60)) THEN RAISE EXCEPTION 'Cita sin pago único coherente' USING ERRCODE='23514'; END IF;
 END LOOP;
 RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS trg_rn_cita_pago ON public.citas;
CREATE CONSTRAINT TRIGGER trg_rn_cita_pago AFTER INSERT OR UPDATE OR DELETE ON public.citas DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION rls_privado.verificar_pago_cita();
DROP TRIGGER IF EXISTS trg_rn_pago_cita ON public.pagos;
CREATE CONSTRAINT TRIGGER trg_rn_pago_cita AFTER INSERT OR UPDATE OR DELETE ON public.pagos DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION rls_privado.verificar_pago_cita();

CREATE TABLE IF NOT EXISTS public.tarifas (
 id int PRIMARY KEY DEFAULT 1 CHECK(id=1), monto numeric(12,2) NOT NULL CHECK(monto>0 AND monto::text NOT IN ('NaN','Infinity','-Infinity')),
 actualizado_por int NOT NULL REFERENCES public.usuarios(id), actualizado_en timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.tarifas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tarifas FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_auditoria ON public.tarifas;
CREATE TRIGGER trg_auditoria AFTER INSERT OR UPDATE OR DELETE ON public.tarifas FOR EACH ROW EXECUTE FUNCTION rls_privado.registrar_auditoria();
-- No hay tarifa inventada. Admin debe configurar una por RPC.

-- PD-01 y PD-02: listas explícitas privadas, vacías por defecto.
-- Solo operador SQL de confianza puede conceder/revocar; no representan resolución definitiva de PD.
CREATE TABLE IF NOT EXISTS rls_privado.relaciones_clinicas (
 psicologo_id int REFERENCES public.psicologos(id), paciente_id int REFERENCES public.pacientes(id),
 autorizado_en timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(psicologo_id,paciente_id));
CREATE TABLE IF NOT EXISTS rls_privado.resumenes_autorizados (
 resumen_id int PRIMARY KEY REFERENCES public.resumenes_clinicos(id) ON DELETE RESTRICT,
 autorizado_en timestamptz NOT NULL DEFAULT now());
ALTER TABLE rls_privado.relaciones_clinicas ENABLE ROW LEVEL SECURITY;
ALTER TABLE rls_privado.resumenes_autorizados ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA rls_privado FROM PUBLIC,anon,authenticated;

-- Helpers sin recursión: identidad/rol provienen de tablas, nunca de metadata editable.
CREATE OR REPLACE FUNCTION rls_privado.usuario_actual() RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT id FROM public.usuarios WHERE auth_user_id=auth.uid() AND activo $$;
CREATE OR REPLACE FUNCTION rls_privado.rol_actual() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT lower(r.nombre) FROM public.usuarios u JOIN public.roles r ON r.id=u.rol_id WHERE u.id=rls_privado.usuario_actual() $$;
CREATE OR REPLACE FUNCTION rls_privado.paciente_actual() RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT id FROM public.pacientes WHERE usuario_id=rls_privado.usuario_actual() AND rls_privado.rol_actual()='paciente' $$;
CREATE OR REPLACE FUNCTION rls_privado.psicologo_actual() RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT id FROM public.psicologos WHERE usuario_id=rls_privado.usuario_actual() AND rls_privado.rol_actual()='psicologo' $$;
CREATE OR REPLACE FUNCTION rls_privado.es_mi_paciente(p_paciente_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM rls_privado.relaciones_clinicas WHERE psicologo_id=rls_privado.psicologo_actual() AND paciente_id=p_paciente_id) $$;
CREATE OR REPLACE FUNCTION rls_privado.es_mi_cita_paciente(p_cita_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.citas WHERE id=p_cita_id AND paciente_id=rls_privado.paciente_actual()) $$;
CREATE OR REPLACE FUNCTION rls_privado.es_mi_cita_psicologo(p_cita_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.citas WHERE id=p_cita_id AND psicologo_id=rls_privado.psicologo_actual()) $$;
CREATE OR REPLACE FUNCTION rls_privado.es_mi_sesion_psicologo(p_sesion_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.sesiones WHERE id=p_sesion_id AND psicologo_id=rls_privado.psicologo_actual() AND rls_privado.es_mi_paciente(paciente_id)) $$;
CREATE OR REPLACE FUNCTION rls_privado.usuario_es_paciente(p_usuario_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.pacientes p JOIN public.usuarios u ON u.id=p.usuario_id JOIN public.roles r ON r.id=u.rol_id WHERE u.id=p_usuario_id AND lower(r.nombre)='paciente') $$;
CREATE OR REPLACE FUNCTION rls_privado.psicologo_activo(p_psicologo_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.psicologos p JOIN public.usuarios u ON u.id=p.usuario_id JOIN public.roles r ON r.id=u.rol_id WHERE p.id=p_psicologo_id AND u.activo AND lower(r.nombre)='psicologo') $$;
CREATE OR REPLACE FUNCTION rls_privado.usuario_clinico_visible(p_usuario int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.pacientes p WHERE p.usuario_id=p_usuario AND rls_privado.es_mi_paciente(p.id)) $$;
CREATE OR REPLACE FUNCTION rls_privado.resumen_visible(p_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.resumenes_clinicos r JOIN public.sesiones s ON s.id=r.sesion_id JOIN rls_privado.resumenes_autorizados a ON a.resumen_id=r.id WHERE r.id=p_id AND r.publicado AND s.paciente_id=rls_privado.paciente_actual()) $$;
CREATE OR REPLACE FUNCTION rls_privado.pago_visible(p_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.pagos p WHERE p.id=p_id AND (rls_privado.rol_actual()='administrador' OR rls_privado.es_mi_cita_paciente(p.cita_id))) $$;
CREATE OR REPLACE FUNCTION rls_privado.qr_vigente_id() RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT id FROM public.qr_pagos ORDER BY creado_en DESC,id DESC LIMIT 1 $$;

-- Registro público: paciente fijo. Alta inicial de admin/psicólogo únicamente mediante
-- Auth Admin API, con raw_app_meta_data.consultorio_rol (NO user_metadata).
CREATE OR REPLACE FUNCTION public.registrar_paciente() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r int; u int; f date; n text; a text; rol text; licencia text;
BEGIN
 rol:=coalesce(NEW.raw_app_meta_data->>'consultorio_rol','paciente');
 IF rol NOT IN('paciente','psicologo','administrador') THEN RAISE EXCEPTION 'Rol de aprovisionamiento inválido'; END IF;
 SELECT id INTO STRICT r FROM public.roles WHERE lower(nombre)=rol;
 n:=nullif(btrim(NEW.raw_user_meta_data->>'nombres'),''); a:=nullif(btrim(NEW.raw_user_meta_data->>'apellidos'),'');
 IF n IS NULL OR a IS NULL THEN RAISE EXCEPTION 'Nombres y apellidos obligatorios'; END IF;
 INSERT INTO public.usuarios(auth_user_id,rol_id,nombres,apellidos,ci,telefono) VALUES(NEW.id,r,n,a,nullif(btrim(NEW.raw_user_meta_data->>'ci'),''),nullif(btrim(NEW.raw_user_meta_data->>'telefono'),'')) RETURNING id INTO u;
 IF rol='paciente' THEN
  f:=(NEW.raw_user_meta_data->>'fecha_nacimiento')::date;
  IF f IS NULL OR NOT isfinite(f) OR f>(clock_timestamp() AT TIME ZONE 'America/La_Paz')::date THEN RAISE EXCEPTION 'Fecha de nacimiento inválida'; END IF;
  INSERT INTO public.pacientes(usuario_id,fecha_nacimiento,direccion) VALUES(u,f,nullif(btrim(NEW.raw_user_meta_data->>'direccion'),''));
 ELSIF rol='psicologo' THEN
  licencia:=nullif(btrim(NEW.raw_user_meta_data->>'numero_licencia'),'');
  IF licencia IS NULL THEN RAISE EXCEPTION 'Número de licencia obligatorio'; END IF;
  INSERT INTO public.psicologos(usuario_id,numero_licencia,especialidad) VALUES(u,licencia,nullif(btrim(NEW.raw_user_meta_data->>'especialidad'),''));
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trigger_registrar_paciente ON auth.users;
CREATE TRIGGER trigger_registrar_paciente AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.registrar_paciente();
REVOKE EXECUTE ON FUNCTION public.registrar_paciente() FROM PUBLIC,anon,authenticated;

-- RLS: lecturas mínimas. Escrituras administrativas y de agenda/pago exclusivamente por RPC.
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON public.roles,public.estados,public.usuarios,public.pacientes,public.psicologos,public.disponibilidades,public.citas,public.pagos,public.historiales_clinicos,public.sesiones,public.diagnosticos,public.indicaciones,public.resumenes_clinicos,public.qr_pagos,public.comprobantes,public.tarifas TO authenticated;
-- No exponer snapshots de auditoría antiguos ni IDs de registros clínicos a administración.
GRANT SELECT(id,tabla,registro_id,operacion,usuario_aplicacion,usuario_bd,fecha,actor_tipo,estado_anterior,estado_nuevo) ON public.auditoria TO authenticated;
GRANT UPDATE(nombres,apellidos,ci,telefono) ON public.usuarios TO authenticated;
GRANT UPDATE(fecha_nacimiento,direccion) ON public.pacientes TO authenticated;
GRANT UPDATE(especialidad) ON public.psicologos TO authenticated;
CREATE POLICY roles_rn_select ON public.roles FOR SELECT TO authenticated USING(rls_privado.rol_actual() IN ('paciente','psicologo','administrador'));
CREATE POLICY estados_rn_select ON public.estados FOR SELECT TO authenticated USING(rls_privado.rol_actual() IN ('paciente','psicologo','administrador'));
CREATE POLICY usuarios_rn_select ON public.usuarios FOR SELECT TO authenticated USING(id=rls_privado.usuario_actual() OR (rls_privado.rol_actual()='administrador' AND rls_privado.usuario_es_paciente(id)) OR rls_privado.usuario_clinico_visible(id));
CREATE POLICY usuarios_rn_update ON public.usuarios FOR UPDATE TO authenticated USING(id=rls_privado.usuario_actual() OR (rls_privado.rol_actual()='administrador' AND rls_privado.usuario_es_paciente(id))) WITH CHECK(id=rls_privado.usuario_actual() OR (rls_privado.rol_actual()='administrador' AND rls_privado.usuario_es_paciente(id)));
CREATE POLICY pacientes_rn_select ON public.pacientes FOR SELECT TO authenticated USING(id=rls_privado.paciente_actual() OR rls_privado.rol_actual()='administrador' OR rls_privado.es_mi_paciente(id));
CREATE POLICY pacientes_rn_update ON public.pacientes FOR UPDATE TO authenticated USING(id=rls_privado.paciente_actual() OR rls_privado.rol_actual()='administrador') WITH CHECK(id=rls_privado.paciente_actual() OR rls_privado.rol_actual()='administrador');
CREATE POLICY psicologos_rn_select ON public.psicologos FOR SELECT TO authenticated USING(id=rls_privado.psicologo_actual() OR rls_privado.rol_actual()='administrador');
CREATE POLICY psicologos_rn_update ON public.psicologos FOR UPDATE TO authenticated USING(id=rls_privado.psicologo_actual()) WITH CHECK(id=rls_privado.psicologo_actual());
CREATE POLICY disponibilidades_rn_select ON public.disponibilidades FOR SELECT TO authenticated USING(rls_privado.rol_actual()='administrador' OR (rls_privado.rol_actual() IN ('paciente','psicologo') AND habilitada AND rls_privado.psicologo_activo(psicologo_id)) OR psicologo_id=rls_privado.psicologo_actual());
CREATE POLICY citas_rn_select ON public.citas FOR SELECT TO authenticated USING(rls_privado.rol_actual()='administrador' OR paciente_id=rls_privado.paciente_actual());
CREATE POLICY pagos_rn_select ON public.pagos FOR SELECT TO authenticated USING(rls_privado.rol_actual()='administrador' OR rls_privado.es_mi_cita_paciente(cita_id));
DROP POLICY IF EXISTS tarifas_rn_select ON public.tarifas;
CREATE POLICY tarifas_rn_select ON public.tarifas FOR SELECT TO authenticated USING(rls_privado.rol_actual() IN ('administrador','paciente'));
CREATE POLICY qr_rn_select ON public.qr_pagos FOR SELECT TO authenticated USING(rls_privado.rol_actual()='administrador' OR (rls_privado.rol_actual()='paciente' AND id=rls_privado.qr_vigente_id()));
CREATE POLICY comprobantes_rn_select ON public.comprobantes FOR SELECT TO authenticated USING(pago_id IS NOT NULL AND rls_privado.pago_visible(pago_id));
CREATE POLICY auditoria_rn_select ON public.auditoria FOR SELECT TO authenticated USING(rls_privado.rol_actual()='administrador' AND tabla NOT IN ('historiales_clinicos','sesiones','diagnosticos','indicaciones','resumenes_clinicos','relaciones_clinicas','resumenes_autorizados'));

-- Comprobar asociación clínica sin exponer costos de las citas al profesional.
CREATE OR REPLACE FUNCTION rls_privado.sesion_valida(p_cita int,p_paciente int,p_psicologo int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT p_psicologo=rls_privado.psicologo_actual() AND rls_privado.es_mi_paciente(p_paciente) AND EXISTS(SELECT 1 FROM public.citas c WHERE c.id=p_cita AND c.paciente_id=p_paciente AND c.psicologo_id=p_psicologo AND rls_privado.nombre_estado(c.estado)='realizada') $$;
-- Clínica: sin acceso directo para paciente/admin. Solo relación explícita + sesión propia.
CREATE POLICY historiales_rn_select ON public.historiales_clinicos FOR SELECT TO authenticated USING(rls_privado.es_mi_paciente(paciente_id));
CREATE POLICY sesiones_rn_select ON public.sesiones FOR SELECT TO authenticated USING(psicologo_id=rls_privado.psicologo_actual() AND rls_privado.es_mi_paciente(paciente_id));
CREATE POLICY diagnosticos_rn_select ON public.diagnosticos FOR SELECT TO authenticated USING(rls_privado.es_mi_sesion_psicologo(sesion_id));
CREATE POLICY indicaciones_rn_select ON public.indicaciones FOR SELECT TO authenticated USING(rls_privado.es_mi_sesion_psicologo(sesion_id));
CREATE POLICY resumenes_rn_select ON public.resumenes_clinicos FOR SELECT TO authenticated USING(rls_privado.es_mi_sesion_psicologo(sesion_id) OR rls_privado.resumen_visible(id));
GRANT INSERT(paciente_id,creado_por,antecedentes), UPDATE(antecedentes) ON public.historiales_clinicos TO authenticated;
CREATE POLICY historiales_rn_insert ON public.historiales_clinicos FOR INSERT TO authenticated WITH CHECK(rls_privado.es_mi_paciente(paciente_id) AND creado_por=rls_privado.psicologo_actual());
CREATE POLICY historiales_rn_update ON public.historiales_clinicos FOR UPDATE TO authenticated USING(rls_privado.es_mi_paciente(paciente_id)) WITH CHECK(rls_privado.es_mi_paciente(paciente_id));
GRANT INSERT(historial_id,paciente_id,psicologo_id,cita_id,observaciones_privadas), UPDATE(observaciones_privadas) ON public.sesiones TO authenticated;
CREATE POLICY sesiones_rn_insert ON public.sesiones FOR INSERT TO authenticated WITH CHECK(psicologo_id=rls_privado.psicologo_actual() AND rls_privado.es_mi_paciente(paciente_id) AND rls_privado.sesion_valida(cita_id,paciente_id,psicologo_id) AND EXISTS(SELECT 1 FROM public.historiales_clinicos h WHERE h.id=sesiones.historial_id AND h.paciente_id=sesiones.paciente_id));
CREATE POLICY sesiones_rn_update ON public.sesiones FOR UPDATE TO authenticated USING(psicologo_id=rls_privado.psicologo_actual() AND rls_privado.es_mi_paciente(paciente_id)) WITH CHECK(psicologo_id=rls_privado.psicologo_actual() AND rls_privado.es_mi_paciente(paciente_id));
GRANT INSERT(sesion_id,codigo,descripcion),UPDATE(codigo,descripcion) ON public.diagnosticos TO authenticated;
GRANT INSERT(sesion_id,descripcion),UPDATE(descripcion) ON public.indicaciones TO authenticated;
GRANT INSERT(sesion_id,contenido),UPDATE(contenido) ON public.resumenes_clinicos TO authenticated;
CREATE POLICY diagnosticos_rn_insert ON public.diagnosticos FOR INSERT TO authenticated WITH CHECK(rls_privado.es_mi_sesion_psicologo(sesion_id));
CREATE POLICY diagnosticos_rn_update ON public.diagnosticos FOR UPDATE TO authenticated USING(rls_privado.es_mi_sesion_psicologo(sesion_id)) WITH CHECK(rls_privado.es_mi_sesion_psicologo(sesion_id));
CREATE POLICY indicaciones_rn_insert ON public.indicaciones FOR INSERT TO authenticated WITH CHECK(rls_privado.es_mi_sesion_psicologo(sesion_id));
CREATE POLICY indicaciones_rn_update ON public.indicaciones FOR UPDATE TO authenticated USING(rls_privado.es_mi_sesion_psicologo(sesion_id)) WITH CHECK(rls_privado.es_mi_sesion_psicologo(sesion_id));
CREATE POLICY resumenes_rn_insert ON public.resumenes_clinicos FOR INSERT TO authenticated WITH CHECK(rls_privado.es_mi_sesion_psicologo(sesion_id) AND NOT publicado);
CREATE POLICY resumenes_rn_update ON public.resumenes_clinicos FOR UPDATE TO authenticated USING(rls_privado.es_mi_sesion_psicologo(sesion_id) AND NOT publicado) WITH CHECK(rls_privado.es_mi_sesion_psicologo(sesion_id) AND NOT publicado);
CREATE OR REPLACE FUNCTION rls_privado.validar_fecha_nacimiento() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN IF NOT isfinite(NEW.fecha_nacimiento) OR NEW.fecha_nacimiento>(clock_timestamp() AT TIME ZONE 'America/La_Paz')::date THEN RAISE EXCEPTION 'Fecha de nacimiento futura'; END IF; RETURN NEW; END $$;
DROP TRIGGER IF EXISTS trg_rn_fecha_nacimiento ON public.pacientes;
CREATE TRIGGER trg_rn_fecha_nacimiento BEFORE INSERT OR UPDATE ON public.pacientes FOR EACH ROW EXECUTE FUNCTION rls_privado.validar_fecha_nacimiento();
CREATE OR REPLACE FUNCTION rls_privado.actualizar_resumen_fecha() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN NEW.actualizado_en:=clock_timestamp(); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS trg_rn_resumen_fecha ON public.resumenes_clinicos;
CREATE TRIGGER trg_rn_resumen_fecha BEFORE UPDATE ON public.resumenes_clinicos FOR EACH ROW EXECUTE FUNCTION rls_privado.actualizar_resumen_fecha();
-- Secuencias: solo las necesarias para INSERT clínico directo.
DO $$ DECLARE t text; s text; BEGIN
 FOREACH t IN ARRAY ARRAY['roles','usuarios','pacientes','psicologos','disponibilidades','estados','citas','pagos','historiales_clinicos','sesiones','diagnosticos','indicaciones','resumenes_clinicos','auditoria','qr_pagos','comprobantes'] LOOP
  s:=pg_get_serial_sequence('public.'||t,'id'); IF s IS NOT NULL THEN EXECUTE format('REVOKE ALL ON SEQUENCE %s FROM PUBLIC,anon,authenticated',s); IF t IN ('historiales_clinicos','sesiones','diagnosticos','indicaciones','resumenes_clinicos') THEN EXECUTE format('GRANT USAGE ON SEQUENCE %s TO authenticated',s); END IF; END IF;
 END LOOP;
END $$;

-- RPC: todas las operaciones mutables usan identidad verificada y privilegio mínimo.
CREATE OR REPLACE FUNCTION rls_privado.exigir_admin() RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$ BEGIN IF rls_privado.rol_actual() IS DISTINCT FROM 'administrador' THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501'; END IF; END $$;
CREATE OR REPLACE FUNCTION rls_privado.exigir_gestor_cita(p_paciente int) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$ BEGIN IF rls_privado.rol_actual() IS DISTINCT FROM 'administrador' AND rls_privado.paciente_actual() IS DISTINCT FROM p_paciente THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501'; END IF; END $$;
-- Un bloqueo transaccional común serializa las escrituras de agenda y evita carreras con el job.
CREATE OR REPLACE FUNCTION rls_privado.bloquear_agenda() RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$ SELECT pg_advisory_xact_lock(76025,1) $$;
CREATE OR REPLACE FUNCTION rls_privado.actualizar_estados_citas() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE instante timestamptz;
BEGIN
 PERFORM rls_privado.bloquear_agenda(); instante:=clock_timestamp();
 PERFORM set_config('consultorio.actor_sistema','cron',true);
 UPDATE public.citas SET estado=rls_privado.estado_id('cancelada'),motivo_cancelacion='Sin confirmación dentro del plazo',actualizado_en=instante WHERE estado=rls_privado.estado_id('pendiente') AND inicio<instante+interval '2 hours';
 UPDATE public.citas SET estado=rls_privado.estado_id('realizada'),actualizado_en=instante WHERE estado=rls_privado.estado_id('confirmada') AND fin<=instante;
END $$;
-- Si el job se invoca durante una RPC de usuario, atribuir las transiciones automáticas al sistema.
-- No invocarlo desde operaciones de usuarios; las validaciones usan statement_timestamp() de cada RPC.
CREATE OR REPLACE FUNCTION public.mi_contexto() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('usuario_id',rls_privado.usuario_actual(),'rol',rls_privado.rol_actual(),'paciente_id',rls_privado.paciente_actual(),'psicologo_id',rls_privado.psicologo_actual()) $$;
CREATE OR REPLACE FUNCTION public.directorio_psicologos() RETURNS TABLE(id int,nombres varchar,apellidos varchar,especialidad varchar) LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT p.id,u.nombres,u.apellidos,p.especialidad FROM public.psicologos p JOIN public.usuarios u ON u.id=p.usuario_id WHERE rls_privado.rol_actual() IN ('paciente','psicologo','administrador') AND rls_privado.psicologo_activo(p.id) ORDER BY u.apellidos,u.nombres,p.id $$;
-- Agenda profesional: proyección sin costo, pago, CI, dirección ni observaciones privadas.
CREATE OR REPLACE FUNCTION public.agenda_psicologo(p_desde timestamptz,p_hasta timestamptz)
RETURNS TABLE(cita_id int,paciente_id int,nombres varchar,apellidos varchar,inicio timestamptz,fin timestamptz,estado text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF rls_privado.rol_actual() IS DISTINCT FROM 'psicologo' THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501'; END IF;
 IF p_desde IS NULL OR p_hasta IS NULL OR p_hasta<=p_desde OR p_hasta-p_desde>interval '90 days' THEN RAISE EXCEPTION 'Rango inválido (máximo 90 días por consulta)'; END IF;
 RETURN QUERY SELECT c.id,c.paciente_id,u.nombres,u.apellidos,c.inicio,c.fin,rls_privado.nombre_estado(c.estado) FROM public.citas c JOIN public.pacientes p ON p.id=c.paciente_id JOIN public.usuarios u ON u.id=p.usuario_id WHERE c.psicologo_id=rls_privado.psicologo_actual() AND c.inicio>=p_desde AND c.inicio<p_hasta ORDER BY c.inicio,c.id;
END $$;
CREATE OR REPLACE FUNCTION public.horarios_disponibles(p_psicologo_id int,p_desde timestamptz,p_hasta timestamptz)
RETURNS TABLE(disponibilidad_id int,inicio timestamptz,fin timestamptz) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF rls_privado.rol_actual() IS NULL OR rls_privado.rol_actual() NOT IN ('paciente','psicologo','administrador') THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501'; END IF;
 IF p_psicologo_id IS NULL OR p_desde IS NULL OR p_hasta IS NULL OR p_hasta<=p_desde OR p_hasta-p_desde>interval '90 days' THEN RAISE EXCEPTION 'Rango de consulta inválido (máximo 90 días por consulta)'; END IF;
 RETURN QUERY SELECT DISTINCT ON (h.slot) d.id,h.slot,h.slot+interval '1 hour'
 FROM public.disponibilidades d CROSS JOIN LATERAL generate_series(greatest(d.inicio,date_trunc('hour',p_desde AT TIME ZONE 'America/La_Paz') AT TIME ZONE 'America/La_Paz'),least(d.fin,p_hasta)-interval '1 hour',interval '1 hour') h(slot)
 WHERE d.psicologo_id=p_psicologo_id AND d.habilitada AND rls_privado.psicologo_activo(d.psicologo_id) AND h.slot>=p_desde AND h.slot>=statement_timestamp()+interval '24 hours'
 AND NOT EXISTS(SELECT 1 FROM public.citas c WHERE c.psicologo_id=d.psicologo_id AND c.inicio=h.slot AND c.estado IN (rls_privado.estado_id('pendiente'),rls_privado.estado_id('confirmada')))
 ORDER BY h.slot,d.id;
END $$;
CREATE OR REPLACE FUNCTION rls_privado.validar_slot(p_disponibilidad int,p_inicio timestamptz,p_excluir int DEFAULT NULL) RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.disponibilidades%ROWTYPE;
BEGIN
 IF p_inicio IS NULL OR NOT isfinite(p_inicio) OR date_trunc('hour',p_inicio AT TIME ZONE 'America/La_Paz')<>p_inicio AT TIME ZONE 'America/La_Paz' OR p_inicio<statement_timestamp()+interval '24 hours' THEN RAISE EXCEPTION 'Horario inválido: hora exacta y mínimo 24 h'; END IF;
 SELECT * INTO d FROM public.disponibilidades WHERE id=p_disponibilidad FOR UPDATE;
 IF NOT FOUND OR NOT d.habilitada OR NOT rls_privado.psicologo_activo(d.psicologo_id) OR p_inicio<d.inicio OR p_inicio+interval '1 hour'>d.fin THEN RAISE EXCEPTION 'Horario no disponible'; END IF;
 IF EXISTS(SELECT 1 FROM public.citas c WHERE c.psicologo_id=d.psicologo_id AND c.inicio=p_inicio AND c.id IS DISTINCT FROM p_excluir AND c.estado IN(rls_privado.estado_id('pendiente'),rls_privado.estado_id('confirmada'))) THEN RAISE EXCEPTION 'Horario ocupado' USING ERRCODE='23505'; END IF;
 RETURN d.psicologo_id;
END $$;
CREATE OR REPLACE FUNCTION public.configurar_tarifa(p_monto numeric) RETURNS public.tarifas LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t public.tarifas%ROWTYPE;
BEGIN
 PERFORM rls_privado.exigir_admin();
 IF p_monto IS NULL OR p_monto::text IN ('NaN','Infinity','-Infinity') OR p_monto<=0 OR p_monto>=10000000000 OR p_monto<>round(p_monto,2) THEN RAISE EXCEPTION 'Tarifa inválida'; END IF;
 INSERT INTO public.tarifas(id,monto,actualizado_por,actualizado_en) VALUES(1,p_monto,rls_privado.usuario_actual(),clock_timestamp()) ON CONFLICT(id) DO UPDATE SET monto=excluded.monto,actualizado_por=excluded.actualizado_por,actualizado_en=excluded.actualizado_en RETURNING * INTO t;
 RETURN t;
END $$;
CREATE OR REPLACE FUNCTION public.guardar_disponibilidad(p_psicologo_id int,p_inicio timestamptz,p_fin timestamptz,p_habilitada boolean DEFAULT true,p_id int DEFAULT NULL) RETURNS public.disponibilidades LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.disponibilidades%ROWTYPE;
BEGIN
 PERFORM rls_privado.exigir_admin(); PERFORM rls_privado.bloquear_agenda();
 IF p_inicio IS NULL OR p_fin IS NULL OR NOT isfinite(p_inicio) OR NOT isfinite(p_fin) OR p_fin<=p_inicio OR p_habilitada IS NULL OR date_trunc('hour',p_inicio AT TIME ZONE 'America/La_Paz')<>p_inicio AT TIME ZONE 'America/La_Paz' OR date_trunc('hour',p_fin AT TIME ZONE 'America/La_Paz')<>p_fin AT TIME ZONE 'America/La_Paz' OR NOT rls_privado.psicologo_activo(p_psicologo_id) THEN RAISE EXCEPTION 'Disponibilidad inválida'; END IF;
 IF p_id IS NULL THEN INSERT INTO public.disponibilidades(psicologo_id,inicio,fin,habilitada) VALUES(p_psicologo_id,p_inicio,p_fin,p_habilitada) RETURNING * INTO d;
 ELSE
  IF EXISTS(SELECT 1 FROM public.citas c WHERE c.disponibilidad_id=p_id AND c.estado IN(rls_privado.estado_id('pendiente'),rls_privado.estado_id('confirmada'))) THEN RAISE EXCEPTION 'Disponibilidad bloqueada por cita activa'; END IF;
  UPDATE public.disponibilidades SET psicologo_id=p_psicologo_id,inicio=p_inicio,fin=p_fin,habilitada=p_habilitada WHERE id=p_id RETURNING * INTO d;
  IF NOT FOUND THEN RAISE EXCEPTION 'Disponibilidad inexistente'; END IF;
 END IF;
 RETURN d;
END $$;
-- p_tarifa_esperada evita guardar un costo diferente al que el usuario vio.
CREATE OR REPLACE FUNCTION public.agendar_cita(p_paciente_id int,p_disponibilidad_id int,p_inicio timestamptz,p_tarifa_esperada numeric) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ps int; t numeric; c public.citas%ROWTYPE; p public.pagos%ROWTYPE;
BEGIN
 IF p_paciente_id IS NULL THEN RAISE EXCEPTION 'Paciente obligatorio'; END IF;
 PERFORM rls_privado.exigir_gestor_cita(p_paciente_id); PERFORM rls_privado.bloquear_agenda();
 IF NOT EXISTS(SELECT 1 FROM public.pacientes pa JOIN public.usuarios u ON u.id=pa.usuario_id JOIN public.roles r ON r.id=u.rol_id WHERE pa.id=p_paciente_id AND u.activo AND lower(r.nombre)='paciente') THEN RAISE EXCEPTION 'Paciente no disponible'; END IF;
 ps:=rls_privado.validar_slot(p_disponibilidad_id,p_inicio);
 SELECT monto INTO t FROM public.tarifas WHERE id=1 FOR SHARE;
 IF t IS NULL OR t<=0 THEN RAISE EXCEPTION 'No hay tarifa válida'; END IF;
 IF p_tarifa_esperada IS DISTINCT FROM t THEN RAISE EXCEPTION 'La tarifa cambió; consulta el precio y confirma nuevamente'; END IF;
 -- El mismo reloj del inicio de la sentencia mantiene los límites inclusivos.
 IF p_inicio<statement_timestamp()+interval '24 hours' THEN RAISE EXCEPTION 'Anticipación mínima de 24 horas'; END IF;
 INSERT INTO public.citas(paciente_id,disponibilidad_id,psicologo_id,inicio,fin,estado,costo,moneda,creado_por,actualizado_en) VALUES(p_paciente_id,p_disponibilidad_id,ps,p_inicio,p_inicio+interval '1 hour',rls_privado.estado_id('pendiente'),t,'BOB',rls_privado.usuario_actual(),clock_timestamp()) RETURNING * INTO c;
 INSERT INTO public.pagos(cita_id,monto,metodo,estado,registrado_por,duracion_minutos,tarifa_aplicada) VALUES(c.id,t,NULL,rls_privado.estado_id('pendiente'),rls_privado.usuario_actual(),60,t) RETURNING * INTO p;
 RETURN jsonb_build_object('cita',to_jsonb(c),'pago',to_jsonb(p));
END $$;
CREATE OR REPLACE FUNCTION public.confirmar_cita(p_cita_id int) RETURNS public.citas LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c public.citas%ROWTYPE;
BEGIN
 PERFORM rls_privado.bloquear_agenda(); SELECT * INTO c FROM public.citas WHERE id=p_cita_id FOR UPDATE;
 IF NOT FOUND OR (rls_privado.rol_actual() IS DISTINCT FROM 'administrador' AND rls_privado.paciente_actual() IS DISTINCT FROM c.paciente_id) THEN RAISE EXCEPTION 'Cita no disponible' USING ERRCODE='42501'; END IF;
 IF c.estado<>rls_privado.estado_id('pendiente') OR c.inicio<statement_timestamp()+interval '2 hours' THEN RAISE EXCEPTION 'No se puede confirmar: estado o plazo inválido'; END IF;
 UPDATE public.citas SET estado=rls_privado.estado_id('confirmada'),actualizado_en=clock_timestamp() WHERE id=c.id RETURNING * INTO c; RETURN c;
END $$;
CREATE OR REPLACE FUNCTION public.cancelar_cita(p_cita_id int,p_motivo text DEFAULT NULL) RETURNS public.citas LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c public.citas%ROWTYPE;
BEGIN
 PERFORM rls_privado.bloquear_agenda(); SELECT * INTO c FROM public.citas WHERE id=p_cita_id FOR UPDATE;
 IF NOT FOUND OR (rls_privado.rol_actual() IS DISTINCT FROM 'administrador' AND rls_privado.paciente_actual() IS DISTINCT FROM c.paciente_id) THEN RAISE EXCEPTION 'Cita no disponible' USING ERRCODE='42501'; END IF;
 IF c.estado NOT IN(rls_privado.estado_id('pendiente'),rls_privado.estado_id('confirmada')) OR c.inicio<statement_timestamp()+interval '2 hours' THEN RAISE EXCEPTION 'No se puede cancelar: estado o plazo inválido'; END IF;
 UPDATE public.citas SET estado=rls_privado.estado_id('cancelada'),motivo_cancelacion=nullif(btrim(p_motivo),''),actualizado_en=clock_timestamp() WHERE id=c.id RETURNING * INTO c; RETURN c;
END $$;
CREATE OR REPLACE FUNCTION public.reprogramar_cita(p_cita_id int,p_disponibilidad_id int,p_inicio timestamptz) RETURNS public.citas LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c public.citas%ROWTYPE; ps int;
BEGIN
 PERFORM rls_privado.bloquear_agenda(); SELECT * INTO c FROM public.citas WHERE id=p_cita_id FOR UPDATE;
 IF NOT FOUND OR (rls_privado.rol_actual() IS DISTINCT FROM 'administrador' AND rls_privado.paciente_actual() IS DISTINCT FROM c.paciente_id) THEN RAISE EXCEPTION 'Cita no disponible' USING ERRCODE='42501'; END IF;
 IF c.estado<>rls_privado.estado_id('pendiente') OR c.inicio<statement_timestamp()+interval '2 hours' THEN RAISE EXCEPTION 'No se puede reprogramar: estado o plazo inválido'; END IF;
 ps:=rls_privado.validar_slot(p_disponibilidad_id,p_inicio,c.id);
 -- Decisión conservadora: reprogramar horario, no reasignar profesional (no definido por RN).
 IF ps<>c.psicologo_id THEN RAISE EXCEPTION 'La reprogramación conserva el psicólogo'; END IF;
 IF c.inicio<statement_timestamp()+interval '2 hours' THEN RAISE EXCEPTION 'Plazo de reprogramación vencido'; END IF;
 UPDATE public.citas SET disponibilidad_id=p_disponibilidad_id,inicio=p_inicio,fin=p_inicio+interval '1 hour',actualizado_en=clock_timestamp() WHERE id=c.id RETURNING * INTO c; RETURN c;
END $$;
CREATE OR REPLACE FUNCTION public.gestionar_pago(p_pago_id int,p_estado text,p_metodo text DEFAULT NULL,p_referencia text DEFAULT NULL) RETURNS public.pagos LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.pagos%ROWTYPE; anterior text; destino text:=lower(btrim(p_estado)); medio text:=nullif(lower(btrim(p_metodo)),'');
BEGIN
 PERFORM rls_privado.exigir_admin(); SELECT * INTO p FROM public.pagos WHERE id=p_pago_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pago inexistente'; END IF;
 anterior:=rls_privado.nombre_estado(p.estado);
 IF destino IS NULL OR NOT ((anterior='pendiente' AND destino IN('en revisión','realizado')) OR (anterior='en revisión' AND destino='realizado')) THEN RAISE EXCEPTION 'Transición de pago no permitida'; END IF;
 IF medio IS NOT NULL AND medio NOT IN('qr','efectivo') THEN RAISE EXCEPTION 'Medio inválido'; END IF;
 medio:=coalesce(medio,p.metodo);
 IF destino='realizado' AND (medio IS NULL OR medio NOT IN('qr','efectivo')) THEN RAISE EXCEPTION 'Indica el medio de pago verificado'; END IF;
 UPDATE public.pagos SET estado=rls_privado.estado_id(destino),metodo=medio,referencia=coalesce(nullif(btrim(p_referencia),''),referencia),validado_por=CASE WHEN destino='realizado' THEN rls_privado.usuario_actual() ELSE NULL END,validado_en=CASE WHEN destino='realizado' THEN clock_timestamp() ELSE NULL END WHERE id=p.id RETURNING * INTO p; RETURN p;
END $$;

-- Storage: privados, límite 5 MiB, no se permite upsert ni borrado de evidencia desde clientes.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES
 ('qr-pagos','qr-pagos',false,5242880,ARRAY['image/jpeg','image/png']),
 ('comprobantes','comprobantes',false,5242880,ARRAY['image/jpeg','image/png','application/pdf'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
-- Ruta: <auth.uid()>/<uuid-aleatorio>.<jpg|jpeg|png|pdf>. No usar nombres ni CI.
CREATE OR REPLACE FUNCTION rls_privado.ruta_propia(p_bucket text,p_ruta text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(split_part(p_ruta,'/',1)=auth.uid()::text AND split_part(p_ruta,'/',2) ~* (CASE WHEN p_bucket='qr-pagos' THEN '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png)$' ELSE '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|pdf)$' END) AND array_length(string_to_array(p_ruta,'/'),1)=2,false) $$;
CREATE OR REPLACE FUNCTION rls_privado.storage_puede_subir(p_bucket text,p_ruta text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT rls_privado.ruta_propia(p_bucket,p_ruta) AND ((p_bucket='qr-pagos' AND rls_privado.rol_actual()='administrador') OR (p_bucket='comprobantes' AND rls_privado.rol_actual()='paciente')) $$;
CREATE OR REPLACE FUNCTION rls_privado.storage_puede_leer(p_bucket text,p_ruta text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(CASE WHEN p_bucket='qr-pagos' THEN (rls_privado.rol_actual()='administrador' OR (rls_privado.rol_actual()='paciente' AND EXISTS(SELECT 1 FROM public.qr_pagos q WHERE q.id=rls_privado.qr_vigente_id() AND q.imagen_uri=p_ruta))) WHEN p_bucket='comprobantes' THEN ((rls_privado.rol_actual()='paciente' AND rls_privado.ruta_propia(p_bucket,p_ruta)) OR EXISTS(SELECT 1 FROM public.comprobantes b WHERE b.archivo_uri=p_ruta AND rls_privado.pago_visible(b.pago_id))) ELSE false END,false) $$;
-- Políticas restrictivas para impedir que políticas permisivas anteriores abran estos buckets.
-- Afectan solo estos dos buckets; las demás políticas de Storage se conservan.
DROP POLICY IF EXISTS rn_storage_anon_select_guard ON storage.objects;
DROP POLICY IF EXISTS rn_storage_anon_insert_guard ON storage.objects;
DROP POLICY IF EXISTS rn_storage_select_guard ON storage.objects;
DROP POLICY IF EXISTS rn_storage_insert_guard ON storage.objects;
DROP POLICY IF EXISTS rn_storage_update_guard ON storage.objects;
DROP POLICY IF EXISTS rn_storage_delete_guard ON storage.objects;
DROP POLICY IF EXISTS rn_storage_select ON storage.objects;
DROP POLICY IF EXISTS rn_storage_insert ON storage.objects;
CREATE POLICY rn_storage_select_guard ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated USING(bucket_id NOT IN('qr-pagos','comprobantes') OR (auth.uid() IS NOT NULL AND rls_privado.storage_puede_leer(bucket_id,name)));
CREATE POLICY rn_storage_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(bucket_id NOT IN('qr-pagos','comprobantes') OR (auth.uid() IS NOT NULL AND rls_privado.storage_puede_subir(bucket_id,name)));
CREATE POLICY rn_storage_update_guard ON storage.objects AS RESTRICTIVE FOR UPDATE TO PUBLIC USING(bucket_id NOT IN('qr-pagos','comprobantes')) WITH CHECK(bucket_id NOT IN('qr-pagos','comprobantes'));
CREATE POLICY rn_storage_delete_guard ON storage.objects AS RESTRICTIVE FOR DELETE TO PUBLIC USING(bucket_id NOT IN('qr-pagos','comprobantes'));
CREATE POLICY rn_storage_anon_select_guard ON storage.objects AS RESTRICTIVE FOR SELECT TO anon USING(bucket_id NOT IN('qr-pagos','comprobantes'));
CREATE POLICY rn_storage_anon_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO anon WITH CHECK(bucket_id NOT IN('qr-pagos','comprobantes'));
CREATE POLICY rn_storage_select ON storage.objects FOR SELECT TO authenticated USING(bucket_id IN('qr-pagos','comprobantes') AND rls_privado.storage_puede_leer(bucket_id,name));
CREATE POLICY rn_storage_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id IN('qr-pagos','comprobantes') AND rls_privado.storage_puede_subir(bucket_id,name));
-- Verificar existencia y propietario REAL del objeto registrado por Storage. MIME declarado no prueba contenido binario.
CREATE OR REPLACE FUNCTION rls_privado.validar_objeto(p_bucket text,p_ruta text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m jsonb;
BEGIN
 IF NOT rls_privado.storage_puede_subir(p_bucket,p_ruta) THEN RAISE EXCEPTION 'Ruta de archivo inválida'; END IF;
 SELECT metadata INTO m FROM storage.objects WHERE bucket_id=p_bucket AND name=p_ruta AND owner_id=auth.uid()::text;
 IF NOT FOUND OR coalesce(m->>'size','') !~ '^[0-9]+$' OR (m->>'size')::numeric NOT BETWEEN 1 AND 5242880 OR NOT coalesce((m->>'mimetype')=ANY(CASE WHEN p_bucket='qr-pagos' THEN ARRAY['image/jpeg','image/png'] ELSE ARRAY['image/jpeg','image/png','application/pdf'] END),false) THEN RAISE EXCEPTION 'Objeto no encontrado o archivo inválido'; END IF;
 IF NOT coalesce(CASE WHEN p_ruta ~* '\.(jpg|jpeg)$' THEN m->>'mimetype'='image/jpeg' WHEN p_ruta ~* '\.png$' THEN m->>'mimetype'='image/png' WHEN p_ruta ~* '\.pdf$' THEN m->>'mimetype'='application/pdf' ELSE false END,false) THEN RAISE EXCEPTION 'Extensión y MIME no coinciden'; END IF;
END $$;
-- QR: una versión actual, todas las anteriores permanecen. Orden por creado_en + id.
CREATE UNIQUE INDEX IF NOT EXISTS qr_rn_ruta_unique ON public.qr_pagos(imagen_uri);
UPDATE public.qr_pagos SET activo=(id=rls_privado.qr_vigente_id()) WHERE activo IS DISTINCT FROM (id=rls_privado.qr_vigente_id());
CREATE UNIQUE INDEX IF NOT EXISTS qr_rn_unico_activo ON public.qr_pagos(activo) WHERE activo;
CREATE OR REPLACE FUNCTION public.registrar_qr(p_archivo_uri text,p_nombre text DEFAULT 'QR del consultorio',p_descripcion text DEFAULT NULL) RETURNS public.qr_pagos LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE q public.qr_pagos%ROWTYPE;
BEGIN
 PERFORM rls_privado.exigir_admin(); PERFORM pg_advisory_xact_lock(76025,2); PERFORM rls_privado.validar_objeto('qr-pagos',p_archivo_uri);
 IF nullif(btrim(p_nombre),'') IS NULL THEN RAISE EXCEPTION 'Nombre obligatorio'; END IF;
 UPDATE public.qr_pagos SET activo=false WHERE activo;
 INSERT INTO public.qr_pagos(nombre,imagen_uri,descripcion,activo,creado_por,creado_en) VALUES(btrim(p_nombre),p_archivo_uri,p_descripcion,true,rls_privado.usuario_actual(),clock_timestamp()) RETURNING * INTO q; RETURN q;
END $$;
CREATE OR REPLACE FUNCTION public.adjuntar_comprobante(p_pago_id int,p_archivo_uri text) RETURNS public.comprobantes LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.pagos%ROWTYPE; b public.comprobantes%ROWTYPE;
BEGIN
 IF rls_privado.rol_actual() IS DISTINCT FROM 'paciente' THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501'; END IF;
 SELECT * INTO p FROM public.pagos WHERE id=p_pago_id FOR UPDATE;
 IF NOT FOUND OR NOT rls_privado.es_mi_cita_paciente(p.cita_id) THEN RAISE EXCEPTION 'Pago no disponible' USING ERRCODE='42501'; END IF;
 IF rls_privado.nombre_estado(p.estado) NOT IN ('pendiente','en revisión') OR (rls_privado.nombre_estado(p.estado)='pendiente' AND EXISTS(SELECT 1 FROM public.comprobantes WHERE pago_id=p.id)) THEN RAISE EXCEPTION 'Carga no permitida para este estado'; END IF;
 PERFORM rls_privado.validar_objeto('comprobantes',p_archivo_uri);
 INSERT INTO public.comprobantes(archivo_uri,subido_por,pago_id,creado_en) VALUES(p_archivo_uri,rls_privado.usuario_actual(),p.id,clock_timestamp()) RETURNING * INTO b;
 UPDATE public.pagos SET comprobante=b.id WHERE id=p.id; RETURN b;
END $$;

-- Permisos EXECUTE explícitos. El esquema privado NO debe exponerse en Data API.
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA rls_privado FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION rls_privado.usuario_actual(),rls_privado.rol_actual(),rls_privado.paciente_actual(),rls_privado.psicologo_actual(),rls_privado.es_mi_paciente(int),rls_privado.es_mi_cita_paciente(int),rls_privado.es_mi_sesion_psicologo(int),rls_privado.usuario_es_paciente(int),rls_privado.psicologo_activo(int),rls_privado.usuario_clinico_visible(int),rls_privado.nombre_estado(int),rls_privado.resumen_visible(int),rls_privado.pago_visible(int),rls_privado.qr_vigente_id(),rls_privado.storage_puede_subir(text,text),rls_privado.storage_puede_leer(text,text),rls_privado.sesion_valida(int,int,int) TO authenticated;
DO $$ DECLARE f text; BEGIN
 FOREACH f IN ARRAY ARRAY['mi_contexto()','directorio_psicologos()','agenda_psicologo(timestamptz,timestamptz)','horarios_disponibles(int,timestamptz,timestamptz)','configurar_tarifa(numeric)','guardar_disponibilidad(int,timestamptz,timestamptz,boolean,int)','agendar_cita(int,int,timestamptz,numeric)','confirmar_cita(int)','cancelar_cita(int,text)','reprogramar_cita(int,int,timestamptz)','gestionar_pago(int,text,text,text)','registrar_qr(text,text,text)','adjuntar_comprobante(int,text)'] LOOP
  EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC,anon,authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO authenticated';
 END LOOP;
END $$;
-- Las funciones futuras deben revocar PUBLIC explícitamente; no se modifican privilegios por defecto de otros objetos.

-- CU-25: Supabase Cron. Si la extensión no está disponible, la migración falla y revierte todo.
CREATE EXTENSION IF NOT EXISTS pg_cron;
DO $$ DECLARE j bigint; BEGIN
 FOR j IN SELECT jobid FROM cron.job WHERE jobname='consultorio-estados-citas' AND username=current_user LOOP PERFORM cron.unschedule(j); END LOOP;
 PERFORM cron.schedule('consultorio-estados-citas','* * * * *','SELECT rls_privado.actualizar_estados_citas();');
END $$;
SELECT rls_privado.actualizar_estados_citas();
NOTIFY pgrst, 'reload schema';
COMMIT;

-- Verificación de instalación (no sustituye pruebas con JWT reales).
SELECT tablename,rowsecurity FROM pg_tables WHERE schemaname='public' AND tablename IN ('roles','usuarios','pacientes','psicologos','disponibilidades','estados','citas','pagos','historiales_clinicos','sesiones','diagnosticos','indicaciones','resumenes_clinicos','auditoria','qr_pagos','comprobantes','tarifas') ORDER BY tablename;
SELECT jobname,schedule,active FROM cron.job WHERE jobname='consultorio-estados-citas';
-- Configurar la tarifa REAL desde una sesión de administrador: rpc('configurar_tarifa',{p_monto: ...}).
-- PD-01/02: sin autorizaciones clínicas nuevas por defecto. No insertar relaciones ni publicar hasta aprobación.
-- Si hay archivos históricos fuera de estos buckets, deben copiarse/verificarse por un operador antes de usarlos.
