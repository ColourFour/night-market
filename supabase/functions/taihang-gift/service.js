const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const table = 'taihang_gift_signups';
// Wednesday, December 30, 2026 at 23:59:59 Beijing Time (UTC+8)
const DEADLINE_ISO = '2026-12-30T23:59:59+08:00';
const DEADLINE_MS = Date.parse(DEADLINE_ISO);

const digest = async (value) =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));

async function matches(a, b) {
  const [l, r] = await Promise.all([digest(a), digest(b)]);
  return l.reduce((diff, v, i) => diff | (v ^ r[i]), 0) === 0;
}

export function handler({ env, request }) {
  const origin = new URL(
    env('NIGHT_MARKET_SITE_URL') || 'https://colourfour.github.io/night-market/'
  ).origin;
  const base = env('SUPABASE_URL') + '/rest/v1/';
  const service = env('SUPABASE_SERVICE_ROLE_KEY');
  const headers = {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'OPTIONS, GET, POST',
    'access-control-allow-headers': 'content-type, authorization',
    'cache-control': 'no-store',
    vary: 'Origin',
    'content-type': 'application/json',
    'x-content-type-options': 'nosniff',
  };
  const reply = (status, body) =>
    new Response(body === null ? null : JSON.stringify(body), { status, headers });

  async function db(path, body, prefer) {
    const r = await request(base + path, {
      headers: {
        apikey: service,
        Authorization: 'Bearer ' + service,
        'Content-Type': 'application/json',
        ...(prefer ? { Prefer: prefer } : {}),
      },
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw Error('Storage unavailable');
    if (prefer && prefer.includes('return=minimal')) {
      await r.body?.cancel();
      return null;
    }
    return r.json();
  }

  return async (req) => {
    if (req.headers.has('origin') && req.headers.get('origin') !== origin) {
      return reply(403, { error: 'Wrong origin' });
    }
    if (req.method === 'OPTIONS') return reply(204, null);
    if (!service) return reply(503, { error: 'Setup unavailable' });

    try {
      const url = new URL(req.url);

      if (req.method === 'GET') {
        // Safe public aggregate count only — never exposes student names
        if (url.searchParams.get('public') === 'count') {
          const r = await request(base + table + '?select=id', {
            headers: {
              apikey: service,
              Authorization: 'Bearer ' + service,
              Prefer: 'count=exact',
              Range: '0-0',
            },
            method: 'GET',
            signal: AbortSignal.timeout(10000),
          });
          if (!r.ok) throw Error('Count unavailable');
          await r.body?.cancel();
          const cr = r.headers.get('content-range') || '*/0';
          const count = Number(cr.split('/')[1]) || 0;
          return reply(200, {
            count,
            open: Date.now() <= DEADLINE_MS,
            deadline: DEADLINE_ISO,
          });
        }

        // Teacher-only full roster read (reuses existing Night Market teacher key)
        const auth = req.headers.get('authorization') || '';
        const deny = () => reply(401, { error: 'Teacher access required' });
        if (!/^Bearer [a-f0-9]{48}$/.test(auth)) return deny();
        const key =
          env('NIGHT_MARKET_TEACHER_KEY') ||
          (await db('night_market_state?id=eq.1&select=key:game->>teacherKey'))[0]?.key;
        if (!key || !(await matches(auth, 'Bearer ' + key))) return deny();

        const rows = await db(
          table + '?select=id,submitted_at,student_name,grade,budget_confirmed,gift_note&order=submitted_at.desc&limit=500'
        );
        return reply(200, { rows, deadline: DEADLINE_ISO, open: Date.now() <= DEADLINE_MS });
      }

      if (req.method !== 'POST') return reply(405, { error: 'Unsupported method' });
      if (!/^application\/json(?:;|$)/i.test(req.headers.get('content-type') || '')) {
        return reply(415, { error: 'Use JSON' });
      }
      if (Date.now() > DEADLINE_MS) {
        return reply(410, { error: 'Sign-ups closed on Dec 30, 2026.' });
      }

      const reader = req.body?.getReader();
      const bytes = new Uint8Array(2048);
      let size = 0;
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (size + value.length > bytes.length) {
            await reader.cancel();
            return reply(413, { error: 'Payload too large' });
          }
          bytes.set(value, size);
          size += value.length;
        }
      }

      const invalid = () => reply(400, { error: 'Invalid sign-up details' });
      let input;
      try {
        input = JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)));
      } catch {
        return invalid();
      }

      const ctrlRe = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u;
      const id = input?.id;
      const student_name =
        typeof input?.student_name === 'string'
          ? input.student_name.trim().replace(/\s+/g, ' ').normalize('NFC')
          : '';
      const grade = input?.grade;
      const budget_confirmed = input?.budget_confirmed === true;
      const gift_note =
        typeof input?.gift_note === 'string'
          ? input.gift_note.trim().replace(/\s+/g, ' ').normalize('NFC')
          : '';

      if (
        typeof id !== 'string' ||
        !uuid.test(id) ||
        !student_name ||
        [...student_name].length > 40 ||
        ctrlRe.test(student_name) ||
        !['G10', 'G11', 'G12'].includes(grade) ||
        !budget_confirmed ||
        [...gift_note].length > 120 ||
        ctrlRe.test(gift_note) ||
        input.version !== 1
      ) {
        return invalid();
      }

      const allowed = await db('rpc/night_market_limit', {
        bucket_key: Array.from(await digest('taihang-gift:global:v1'), (n) =>
          n.toString(16).padStart(2, '0')
        ).join(''),
        max_hits: 180,
        window_seconds: 60,
      });
      if (!allowed) return reply(429, { error: 'Too many requests, retry shortly' });

      await db(
        table + '?on_conflict=id',
        { id, version: 1, student_name, grade, budget_confirmed: true, gift_note },
        'resolution=ignore-duplicates,return=minimal'
      );

      return reply(200, { saved: true, id, student_name, grade });
    } catch {
      return reply(503, { error: 'Please retry' });
    }
  };
}
