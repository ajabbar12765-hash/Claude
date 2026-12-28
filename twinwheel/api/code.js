import { codeIsRight, WRONG_CODE } from '../lib/code.js';

// Checks the class code before the quiz starts, so nobody finds out it was wrong at the end.
export async function POST(req) {
  const body = await req.json().catch(() => null);
  const ok = codeIsRight(body?.code);
  return Response.json(ok ? { ok } : { error: WRONG_CODE }, { status: ok ? 200 : 403, headers: { 'cache-control': 'no-store' } });
}
