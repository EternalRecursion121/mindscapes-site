import type { APIRoute } from 'astro';
import { sql } from 'drizzle-orm';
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

  const intent = field(form, 'intent', 20);
  const email = field(form, 'email', 320).toLowerCase();
  const name = field(form, 'name', 200) || null;
  const referral = field(form, 'referral', 500) || null;

  if (intent !== 'updates' && intent !== 'involved') return json(400, { error: 'Please choose how you’d like to hear from us.' });
  if (!EMAIL.test(email)) return json(400, { error: 'That email address doesn’t look right.' });

  const db = getDb();
  if (!db) return json(503, { error: 'Submissions aren’t open just yet — please try again soon.' });

  try {
    if (intent === 'updates') {
      // Never downgrade someone who has already asked to get involved.
      await db.insert(interest).values({ email, name, intent, referral }).onConflictDoNothing({ target: interest.email });
      return json(200, { ok: true });
    }

    const roles = [...new Set(form.getAll('roles').filter((r): r is string => typeof r === 'string' && Object.hasOwn(ROLES, r)))];
    const affiliation = field(form, 'affiliation', 200) || null;
    const message = field(form, 'message', 4000) || null;
    const links = field(form, 'links', 1000) || null;

    if (!name) return json(400, { error: 'Please tell us your name.' });
    if (!roles.length) return json(400, { error: 'Please pick at least one role.' });

    const values = { email, name, intent, roles, affiliation, message, links, referral };
    await db
      .insert(interest)
      .values(values)
      .onConflictDoUpdate({ target: interest.email, set: { ...values, updatedAt: sql`now()` } });
  } catch (err) {
    console.error('interest insert failed', err);
    return json(500, { error: 'Something went wrong on our side. Please try again.' });
  }

  return json(200, { ok: true });
};
