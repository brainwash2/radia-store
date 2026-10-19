/**
 * Admin authorization gate.
 *
 * STEP 4 PENDING — this stub deliberately throws so that no CRUD action can
 * accidentally run without a real guard. Replace this implementation in
 * Step 4 with a session check (Supabase Auth + admin role, or signed cookie).
 *
 * Every server action under `lib/actions/admin-*` calls this BEFORE touching
 * the service-role client.
 */
export async function requireAdmin(): Promise<void> {
  throw new Error('Step 4 pending');
}