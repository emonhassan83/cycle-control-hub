import { API, bearer, createTestApp, signIn, signUp, type TestContext } from './helpers.js';

describe('foundation: auth, envelope, tenancy', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => ctx?.close());

  it('health is public and wrapped in the envelope', async () => {
    const res = await ctx.http.get(`${API}/health`).expect(200);
    expect(res.body).toMatchObject({ success: true, data: { status: 'ok', db: 'up' } });
  });

  it('rejects protected routes without a bearer token', async () => {
    const res = await ctx.http.get(`${API}/auth/me`).expect(401);
    expect(res.body).toMatchObject({ success: false, statusCode: 401 });
  });

  it('registers, never leaks the password hash, and validates input', async () => {
    const bad = await ctx.http.post(`${API}/auth/register`).send({ name: 'x', email: 'nope', password: 'short', extra: 1 }).expect(400);
    expect(bad.body.errors.length).toBeGreaterThan(0);

    const { token } = await signUp(ctx, 'rider@example.com');
    const me = await ctx.http.get(`${API}/auth/me`).set(bearer(token)).expect(200);
    expect(me.body.data).toMatchObject({ email: 'rider@example.com', role: 'customer' });
    expect(me.body.data.id).toMatch(/^[a-f\d]{24}$/);
    expect(JSON.stringify(me.body)).not.toContain('passwordHash');

    await ctx.http.post(`${API}/auth/register`).send({ name: 'Dup', email: 'rider@example.com', password: 'Password123' }).expect(409);
  });

  it('does not re-hash the password on unrelated saves (legacy D1)', async () => {
    await signUp(ctx, 'd1@example.com');
    const users = ctx.model('User');
    const doc = await users.findOne({ email: 'd1@example.com' }).select('+passwordHash');
    doc!.name = 'Renamed';
    await doc!.save();
    await signIn(ctx, 'd1@example.com');
  });

  it('rotates refresh tokens and revokes the family on reuse', async () => {
    const { cookie } = await signUp(ctx, 'rotate@example.com');
    const first = await ctx.http.post(`${API}/auth/refresh`).set('Cookie', cookie).expect(200);
    const rotated = first.headers['set-cookie'];
    expect(first.body.data.accessToken).toBeTruthy();

    // A parallel request presenting the same token moments later is tolerated (grace window).
    await ctx.http.post(`${API}/auth/refresh`).set('Cookie', cookie).expect(200);

    // Replaying it after the grace window is reuse: 401, and the whole family dies.
    await ctx.model('RefreshToken').updateMany({ usedAt: { $ne: null } }, { usedAt: new Date(Date.now() - 60_000) });
    await ctx.http.post(`${API}/auth/refresh`).set('Cookie', cookie).expect(401);
    await ctx.http.post(`${API}/auth/refresh`).set('Cookie', rotated).expect(401);
  });

  it('password reset works once and ends old sessions', async () => {
    const { cookie } = await signUp(ctx, 'reset@example.com');
    await ctx.http.post(`${API}/auth/forgot-password`).send({ email: 'reset@example.com' }).expect(200);
    await ctx.http.post(`${API}/auth/forgot-password`).send({ email: 'unknown@example.com' }).expect(200);

    const { MailService } = await import('../src/modules/core/core.module.js');
    const mail = ctx.app.get(MailService);
    const msg = mail.outbox.find((m) => m.to === 'reset@example.com' && m.subject.includes('Reset'));
    const token = /token=([\w-]+)/.exec(msg!.text)![1];

    await ctx.http.post(`${API}/auth/reset-password`).send({ token, password: 'NewPass456' }).expect(200);
    await ctx.http.post(`${API}/auth/reset-password`).send({ token, password: 'Again789x' }).expect(400);
    await ctx.http.post(`${API}/auth/refresh`).set('Cookie', cookie).expect(401);
    await signIn(ctx, 'reset@example.com', 'NewPass456');
  });

  it('isolates organizations: members only see their own org, and admin approval is role-gated', async () => {
    const a = await signUp(ctx, 'owner-a@example.com');
    const b = await signUp(ctx, 'owner-b@example.com');

    const orgA = await ctx.http.post(`${API}/organizations/apply`).set(bearer(a.token)).send({ name: 'Alpha Moto', email: 'a@alpha.test' }).expect(201);
    await ctx.http.post(`${API}/organizations/apply`).set(bearer(b.token)).send({ name: 'Bravo Moto', email: 'b@bravo.test' }).expect(201);

    const branchA = await ctx.http
      .post(`${API}/org/branches`)
      .set(bearer(a.token))
      .send({ name: 'Alpha Denver', city: 'Denver', state: 'CO', address: '1 Main St' })
      .expect(201);

    // B cannot read or modify A's branch: 404, not 403 (no existence leak).
    const listB = await ctx.http.get(`${API}/org/branches`).set(bearer(b.token)).expect(200);
    expect(listB.body.data).toHaveLength(0);
    await ctx.http.patch(`${API}/org/branches/${branchA.body.data.id}`).set(bearer(b.token)).send({ name: 'Hijacked' }).expect(404);

    // A customer has no organization; an owner is not a super admin.
    const c = await signUp(ctx, 'plain@example.com');
    await ctx.http.get(`${API}/org`).set(bearer(c.token)).expect(403);
    await ctx.http.get(`${API}/admin/organizations`).set(bearer(a.token)).expect(403);

    // Pending orgs are not public.
    const pub = await ctx.http.get(`${API}/branches`).expect(200);
    expect(pub.body.data).toHaveLength(0);

    // Promote a super admin directly in the DB and approve A.
    await ctx.model('User').updateOne({ email: 'plain@example.com' }, { role: 'super_admin' });
    await ctx.http.patch(`${API}/admin/organizations/${orgA.body.data.id}/status`).set(bearer(c.token)).send({ status: 'approved' }).expect(200);
    const pub2 = await ctx.http.get(`${API}/branches`).expect(200);
    expect(pub2.body.data).toHaveLength(1);
  });
});
