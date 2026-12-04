import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { createToken } from '../src/auth/token.js';

describe('Authentication middleware', () => {
  it('returns 401 when token is missing', async () => {
    const res = await request(app)
      .get('/api/users/1/title-bookmarks');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: 'Authentication required'
    });
  });

  it('returns 401 when token is invalid', async () => {
    const res = await request(app)
      .get('/api/users/1/title-bookmarks')
      .set('Authorization', 'Bearer invalid-token');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: 'Invalid or expired token'
    });
  });

  it('returns 403 when URL user ID does not match token user ID', async () => {
    const token = createToken(1);

    const res = await request(app)
      .get('/api/users/2/title-bookmarks')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      error: 'Forbidden'
    });
  });
});