
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { generateSalt, hashPassword } from '../src/auth/crypto.js';
import { createToken } from '../src/auth/token.js';

describe('GET bookmark routes', () => {
  it("returns a user's title and person bookmarks", async () => {
    const username = `bookmark_test_${Date.now()}`;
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

      const userResult = await pool.query<{ user_id: number }>(
        'SELECT user_id FROM users WHERE username = $1',
        [username]
      );

      const userId = userResult.rows[0].user_id;
      const token = createToken(userId);

      const titleResult = await pool.query<{ title_id: string }>(
        'SELECT BTRIM(title_id) AS title_id FROM title LIMIT 1'
      );

      const personResult = await pool.query<{ person_id: string }>(
        'SELECT BTRIM(person_id) AS person_id FROM person LIMIT 1'
      );

      expect(titleResult.rows.length).toBeGreaterThan(0);
      expect(personResult.rows.length).toBeGreaterThan(0);

      const titleId = titleResult.rows[0].title_id;
      const personId = personResult.rows[0].person_id;

      await pool.query(
        'INSERT INTO title_bookmark (user_id, title_id) VALUES ($1, $2)',
        [userId, titleId]
      );

      await pool.query(
        'INSERT INTO person_bookmark (user_id, person_id) VALUES ($1, $2)',
        [userId, personId]
      );

      const titleResponse = await request(app)
        .get(`/api/users/${userId}/title-bookmarks`)
        .set('Authorization', `Bearer ${token}`);

      expect(titleResponse.status).toBe(200);
      expect(titleResponse.body.items).toHaveLength(1);
      expect(titleResponse.body.items[0].title.url)
        .toBe(`/api/titles/${titleId}`);
      expect(titleResponse.body.items[0].title)
        .toHaveProperty('primary_title');
      expect(titleResponse.body.prev).toBeNull();
      expect(titleResponse.body.next).toBeNull();

      const personResponse = await request(app)
        .get(`/api/users/${userId}/person-bookmarks`)
        .set('Authorization', `Bearer ${token}`);

      expect(personResponse.status).toBe(200);
      expect(personResponse.body.items).toHaveLength(1);
      expect(personResponse.body.items[0].person.url)
        .toBe(`/api/persons/${personId}`);
      expect(personResponse.body.items[0].person)
        .toHaveProperty('primary_name');
      expect(personResponse.body.prev).toBeNull();
      expect(personResponse.body.next).toBeNull();
    } finally {
      await pool.query(
        'DELETE FROM users WHERE username = $1',
        [username]
      );
    }
  }, 15000);
});describe('POST title bookmark route', () => {
  it('creates a title bookmark and rejects duplicates', async () => {
    const username = `title_bookmark_test_${Date.now()}`;
    const email = `${username}@test.test`;
    const password = 'TestPassword123';

    const salt = generateSalt();
    const passwordHash = await hashPassword(salt, password);

    try {
      await pool.query(
        `SELECT Create_user($1, $2, $3, $4)`,
        [username, email, passwordHash, salt]
      );

      const userResult = await pool.query<{ user_id: number }>(
        'SELECT user_id FROM users WHERE username = $1',
        [username]
      );

      const userId = userResult.rows[0].user_id;
      const token = createToken(userId);

      const titleResult = await pool.query<{
        title_id: string;
        primary_title: string;
      }>(
        `SELECT BTRIM(title_id) AS title_id, primary_title
         FROM title
         WHERE primary_title IS NOT NULL
         LIMIT 1`
      );

      expect(titleResult.rows.length).toBeGreaterThan(0);

      const titleId = titleResult.rows[0].title_id;
      const primaryTitle = titleResult.rows[0].primary_title;

      const response = await request(app)
        .post(`/api/users/${userId}/title-bookmarks`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: `/api/titles/${titleId}` });

      const bookmarkUrl =
        `/api/users/${userId}/title-bookmarks/${titleId}`;

      expect(response.status).toBe(201);
      expect(response.headers.location).toBe(bookmarkUrl);
      expect(response.body).toEqual({
        url: bookmarkUrl,
        title: {
          url: `/api/titles/${titleId}`,
          primary_title: primaryTitle
        }
      });

      const duplicateResponse = await request(app)
        .post(`/api/users/${userId}/title-bookmarks`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: `/api/titles/${titleId}` });

      expect(duplicateResponse.status).toBe(409);
      expect(duplicateResponse.body).toEqual({
        error: 'bookmark already exists'
      });
    } finally {
      await pool.query(
        'DELETE FROM users WHERE username = $1',
        [username]
      );
    }
  }, 15000);
});
describe('POST person bookmark route', () => {
  it('creates a person bookmark and rejects duplicates', async () => {
    const username = `person_bookmark_test_${Date.now()}`;
    const email = `${username}@test.test`;
    const password = 'TestPassword123';

    const salt = generateSalt();
    const passwordHash = await hashPassword(salt, password);

    try {
      await pool.query(
        `SELECT Create_user($1, $2, $3, $4)`,
        [username, email, passwordHash, salt]
      );

      const userResult = await pool.query<{ user_id: number }>(
        'SELECT user_id FROM users WHERE username = $1',
        [username]
      );

      const userId = userResult.rows[0].user_id;
      const token = createToken(userId);

      const personResult = await pool.query<{
        person_id: string;
        primary_name: string;
      }>(
        `SELECT BTRIM(person_id) AS person_id, primary_name
         FROM person
         WHERE primary_name IS NOT NULL
         LIMIT 1`
      );

      expect(personResult.rows.length).toBeGreaterThan(0);

      const personId = personResult.rows[0].person_id;
      const primaryName = personResult.rows[0].primary_name;

      const response = await request(app)
        .post(`/api/users/${userId}/person-bookmarks`)
        .set('Authorization', `Bearer ${token}`)
        .send({ person: `/api/persons/${personId}` });

      const bookmarkUrl =
        `/api/users/${userId}/person-bookmarks/${personId}`;

      expect(response.status).toBe(201);
      expect(response.headers.location).toBe(bookmarkUrl);
      expect(response.body).toEqual({
        url: bookmarkUrl,
        person: {
          url: `/api/persons/${personId}`,
          primary_name: primaryName
        }
      });

      const duplicateResponse = await request(app)
        .post(`/api/users/${userId}/person-bookmarks`)
        .set('Authorization', `Bearer ${token}`)
        .send({ person: `/api/persons/${personId}` });

      expect(duplicateResponse.status).toBe(409);
      expect(duplicateResponse.body).toEqual({
        error: 'bookmark already exists'
      });
    } finally {
      await pool.query(
        'DELETE FROM users WHERE username = $1',
        [username]
      );
    }
  }, 15000);
});
describe('DELETE title bookmark route', () => {
  it('deletes a title bookmark and returns 404 when deleted again', async () => {
    const username = `delete_title_${Date.now()}`;
    const password = 'test-password';
    const salt = generateSalt();
    const passwordHash = await hashPassword(salt, password);

    await pool.query(
  `SELECT Create_user($1, $2, $3, $4)`,
  [username, `${username}@test.com`, passwordHash, salt]
);

const userResult = await pool.query<{ user_id: number }>(
  'SELECT user_id FROM users WHERE username = $1',
  [username]
);

const userId = userResult.rows[0].user_id;
    const token = createToken(userId);

    try {
      const titleResult = await pool.query<{ title_id: string }>(
        `SELECT BTRIM(title_id) AS title_id
         FROM title
         WHERE primary_title IS NOT NULL
         LIMIT 1`
      );

      const titleId = titleResult.rows[0].title_id;

      await pool.query(
        'SELECT Create_title_bookmark($1, $2)',
        [userId, titleId]
      );
      

      const firstResponse = await request(app)
        .delete(`/api/users/${userId}/title-bookmarks/${titleId}`)
        .set('Authorization', `Bearer ${token}`);

      expect(firstResponse.status).toBe(204);

      const secondResponse = await request(app)
        .delete(`/api/users/${userId}/title-bookmarks/${titleId}`)
        .set('Authorization', `Bearer ${token}`);

      expect(secondResponse.status).toBe(404);
    } finally {
      await pool.query('DELETE FROM users WHERE user_id = $1', [userId]);
    }
  }, 15000);
});
describe('DELETE person bookmark route', () => {
  it('deletes a person bookmark and returns 404 when deleted again', async () => {
    const username = `delete_person_${Date.now()}`;
    const password = 'test-password';
    const salt = generateSalt();
    const passwordHash = await hashPassword(salt, password);

    await pool.query(
      `SELECT Create_user($1, $2, $3, $4)`,
      [username, `${username}@test.com`, passwordHash, salt]
    );

    const userResult = await pool.query<{ user_id: number }>(
      'SELECT user_id FROM users WHERE username = $1',
      [username]
    );

    const userId = userResult.rows[0].user_id;
    const token = createToken(userId);

    try {
      const personResult = await pool.query<{ person_id: string }>(
        `SELECT BTRIM(person_id) AS person_id
         FROM person
         WHERE primary_name IS NOT NULL
         LIMIT 1`
      );

      const personId = personResult.rows[0].person_id;

      const createResult = await pool.query<{ status: string }>(
  'SELECT Create_person_bookmark($1, $2) AS status',
  [userId, personId]
);

console.log('Person bookmark creation:', createResult.rows[0].status);

const bookmarkCheck = await pool.query<{ exists: boolean }>(
  `SELECT EXISTS (
     SELECT 1
     FROM person_bookmark
     WHERE user_id = $1 AND BTRIM(person_id) = $2
   ) AS exists`,
  [userId, personId]
);

console.log('Person bookmark exists:', bookmarkCheck.rows[0].exists);
      const firstResponse = await request(app)
        .delete(`/api/users/${userId}/person-bookmarks/${personId}`)
        .set('Authorization', `Bearer ${token}`);

      expect(firstResponse.status).toBe(204);

      const secondResponse = await request(app)
        .delete(`/api/users/${userId}/person-bookmarks/${personId}`)
        .set('Authorization', `Bearer ${token}`);

      expect(secondResponse.status).toBe(404);
    } finally {
      await pool.query('DELETE FROM users WHERE user_id = $1', [userId]);
    }
  }, 15000);
});
