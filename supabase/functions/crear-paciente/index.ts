// supabase/functions/crear-paciente/index.ts
// Alta administrativa: invita por correo y el trigger SQL crea un Paciente.
// Desplegar en Supabase Edge Functions. No incluir en src/ ni en el bundle Vite.
import { createClient } from 'npm:@supabase/supabase-js@2';

const url = Deno.env.get('SUPABASE_URL');
const anon = Deno.env.get('SUPABASE_ANON_KEY');
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const origins = (Deno.env.get('CONSULTORIO_ALLOWED_ORIGINS') ?? '')
  .split(',').map((v) => v.trim()).filter(Boolean);
const redirect = Deno.env.get('CONSULTORIO_INVITE_REDIRECT');

function localDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (key: string) => parts.find((p) => p.type === key)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('Origin');
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  });
  if (origin && origins.includes(origin)) headers.set('Access-Control-Allow-Origin', origin);
  const reply = (status: number, message: string) => new Response(
    JSON.stringify({ ok: status < 400, message }), { status, headers },
  );
  if (origin && !origins.includes(origin)) return reply(403, 'Origen no autorizado');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return reply(405, 'Método no permitido');
  if (!url || !anon || !secret || !redirect) return reply(503, 'Alta administrativa no configurada');

  try {
    const authorization = req.headers.get('Authorization') ?? '';
    const token = /^Bearer\s+(\S+)$/i.exec(authorization)?.[1];
    if (!token) return reply(401, 'Inicia sesión');
    // Primero comprobar identidad y rol con la sesión original. No confiar en metadata ni body.
    const caller = createClient(url, anon, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data: identity, error: authError } = await caller.auth.getUser(token);
    if (authError || !identity.user) return reply(401, 'Sesión inválida');
    const { data: context, error: contextError } = await caller.rpc('mi_contexto');
    if (contextError || context?.rol !== 'administrador' || !context?.usuario_id) {
      return reply(403, 'Acceso denegado');
    }

    const text = await req.text();
    if (text.length > 16384) return reply(413, 'Solicitud demasiado grande');
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { return reply(400, 'JSON inválido'); }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return reply(400, 'Datos inválidos');
    const body = raw as Record<string, unknown>;
    const read = (key: string, max: number, required = false): string | null => {
      const input = body[key];
      if (input === undefined || input === null) {
        if (required) throw new Error('INVALID_INPUT');
        return null;
      }
      if (typeof input !== 'string') throw new Error('INVALID_INPUT');
      const value = input.trim();
      if ((required && !value) || value.length > max) throw new Error('INVALID_INPUT');
      return value || null;
    };
    let email: string, nombres: string, apellidos: string, fecha: string;
    let ci: string | null, telefono: string | null, direccion: string | null;
    try {
      email = read('email', 254, true)!;
      nombres = read('nombres', 100, true)!;
      apellidos = read('apellidos', 100, true)!;
      fecha = read('fecha_nacimiento', 10, true)!;
      ci = read('ci', 30); telefono = read('telefono', 20); direccion = read('direccion', 4096);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new Error('INVALID_INPUT');
      const d = new Date(`${fecha}T00:00:00Z`);
      if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== fecha || fecha > localDate()) throw new Error('INVALID_INPUT');
    } catch { return reply(400, 'Revisa el correo, nombres, apellidos y fecha de nacimiento'); }

    // Único uso privilegiado: Auth Admin, nunca consultas a tablas clínicas ni roles elegidos por el cliente.
    const privileged = createClient(url, secret, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { error } = await privileged.auth.admin.inviteUserByEmail(email, {
      redirectTo: redirect,
      data: { nombres, apellidos, fecha_nacimiento: fecha, ci, telefono, direccion },
    });
    if (error) return reply(409, 'No se completó la invitación. Verifica si la cuenta ya existe o si hay datos duplicados.');
    return reply(201, 'Invitación creada. El paciente debe completar el acceso desde su correo.');
  } catch {
    return reply(500, 'No se pudo completar el alta administrativa');
  }
});
