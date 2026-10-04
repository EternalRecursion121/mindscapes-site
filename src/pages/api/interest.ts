import type { APIRoute } from 'astro';
import { getDb } from '../../db';
import { interest, ROLES } from '../../db/schema';

export const prerender = false;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const field = (form: FormData, key: string, max: number) => {
  const v = form.get(key);
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
};

export const POST: APIRoute = async ({ request }) => {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(400, { error: 'Invalid submission.' });
  }

  // Honeypot: real people never see or fill this field.
  if (field(form, 'website', 200)) return json(200, { ok: true });

  const name = field(form, 'name', 200);
  const email = field(form, 'email', 320).toLowerCase();
  const role = field(form, 'role', 40);
  const affiliation = field(form, 'affiliation', 200) || null;
  const message = field(form, 'message', 4000) || null;
  const links = field(form, 'links', 1000) || null;
  const updates = form.get('updates') === 'on';

  if (!name) return json(400, { error: 'Please tell us your name.' });
  if (!EMAIL.test(email)) return json(400, { error: 'That email address doesn’t look right.' });
  if (!Object.hasOwn(ROLES, role)) return json(400, { error: 'Please choose how you’d like to be involved.' });

  const db = getDb();
  if (!db) return json(503, { error: 'Submissions aren’t open just yet — please try again soon.' });

  try {
    await db
      .insert(interest)
      .values({ name, email, role, affiliation, message, links, updates })
      .onConflictDoUpdate({
        target: interest.email,
        set: { name, role, affiliation, message, links, updates },
      });
  } catch (err) {
    console.error('interest insert failed', err);
    return json(500, { error: 'Something went wrong on our side. Please try again.' });
  }

  return json(200, { ok: true });
};
