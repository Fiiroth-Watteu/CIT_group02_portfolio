
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { generateSalt, hashPassword } from '../src/auth/crypto.js';
import { verifyToken } from '../src/auth/token.js';

describe('POST /api/tokens', () => {
  it('returns 400 when username and password are missing', async () => {
    const res = await request(app)
      .post('/api/tokens')
      .send({});

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: 'Username and password are required'
    });
  });

  it('returns 400 when username or password is empty', async () => {
    const res = await request(app)
      .post('/api/tokens')
      .send({ username: '', password: '' });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: 'Username and password are required'
    });
  });

  it('returns 401 for an incorrect username or password', async () => {
    const res = await request(app)
      .post('/api/tokens')
      .send({
        username: 'ThisUserDoesNotExist12345',
        password: 'wrongpassword'
      });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: 'Invalid username or password'
    });
  });

  it('creates a token for a user with the correct password', async () => {
    const username = `login_test_${Date.now()}`;
    const email = `${username}@test.test`;
    const password = 'TestPassword123';

    const salt = generateSalt();
    const passwordHash = await hashPassword(salt, password);

    try {
      const created = await pool.query<{ status: string }>(
        `SELECT Create_user($1, $2, $3, $4) AS status`,
        [username, email, passwordHash, salt]
      );

      expect(created.rows[0].status).toBe('user has been created');

      const res = await request(app)
        .post('/api/tokens')
        .send({ username, password });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeTruthy();

      const userId = Number(res.body.user.split('/').pop());

      expect(verifyToken(res.body.token)).toBe(userId);
    } finally {
      await pool.query(
        'DELETE FROM users WHERE username = $1',
        [username]
      );
    }
  }, 15000);
});
