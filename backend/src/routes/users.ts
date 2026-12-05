import { Router } from 'express';

import { generateSalt, hashPassword } from '../auth/crypto.js';
import { createUser, findUserForLogin, deleteUser} from '../data/user.js';
import { getTitleBookmarks, getPersonBookmarks } from '../data/bookmarks.js';
import { readPageParams, makePage } from '../paging.js';
import { pool } from '../db.js';


export const usersRouter = Router();

// The user representation from docs/api-design.md. Never contains the password or hash (2-A.4).
function toUser(id: number, username: string, email: string) {
  const url = `/api/users/${id}`;
  return {
    url, username, email,
    title_bookmarks: `${url}/title-bookmarks`,
    person_bookmarks: `${url}/person-bookmarks`,
    ratings: `${url}/ratings`,
    searches: `${url}/searches`,
  };
}

// POST /api/users   201 | 400 | 409   create user (open route)
usersRouter.post('/', async (req, res) => {
  const { username, email, password } = req.body ?? {};
  if (![username, email, password].every(v => typeof v === 'string' && v.length > 0)) {
    return res.status(400).json({ error: 'username, email and password are required' });
  }


  // Hash before storing: salted, iterated SHA-256 (2-A.4, security lectures I and II).
  const salt = generateSalt();
  const hash = await hashPassword(salt, password);
  const message = await createUser(username, email, hash, salt);
  if (message !== 'user has been created') {
    return res.status(409).json({ error: message });   // username taken or email in use
  }

  const created = await findUserForLogin(username);
  const user = toUser(created!.user_id, username, email);
  res.status(201).location(user.url).json(user);
});

// DELETE /api/users/{id}
usersRouter.delete('/:id', async (req, res) => {
  const deleted = await deleteUser(Number(req.params.id));
  if (!deleted) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.status(204).end();
});
// Get a user's bookmarked titles.
usersRouter.get('/:id/title-bookmarks', async (req, res, next) => {
  try {
    const userId = Number(req.params.id);
    const params = readPageParams(req.query);

    const rows = await getTitleBookmarks(
      userId,
      params.limit + 1,
      params.offset
    );

    const items = rows.map(title => ({
      url: `/api/users/${userId}/title-bookmarks/${title.title_id}`,
      title: {
        url: `/api/titles/${title.title_id}`,
        primary_title: title.primary_title
      }
    }));

    res.json(makePage(items, params, req.originalUrl));
  } catch (error) {
    next(error);
  }
});

// Get a user's bookmarked persons.
usersRouter.get('/:id/person-bookmarks', async (req, res, next) => {
  try {
    const userId = Number(req.params.id);
    const params = readPageParams(req.query);

    const rows = await getPersonBookmarks(
      userId,
      params.limit + 1,
      params.offset
    );

    const items = rows.map(person => ({
      url: `/api/users/${userId}/person-bookmarks/${person.person_id}`,
      person: {
        url: `/api/persons/${person.person_id}`,
        primary_name: person.primary_name
      }
    }));

    res.json(makePage(items, params, req.originalUrl));
  } catch (error) {
    next(error);
  }
});
// Create a bookmark for a title.
usersRouter.post('/:id/title-bookmarks', async (req, res, next) => {
  try {
    const userId = Number(req.params.id);
    const { title } = req.body ?? {};

    if (
      typeof title !== 'string' ||
      !/^\/api\/titles\/[a-zA-Z0-9]+$/.test(title)
    ) {
      res.status(400).json({ error: 'Invalid title URL' });
      return;
    }

    const titleId = title.split('/').pop()!;

    const result = await pool.query<{ status: string }>(
      'SELECT Create_title_bookmark($1, $2) AS status',
      [userId, titleId]
    );

    const status = result.rows[0].status;

    if (status === 'title not found' || status === 'user not found') {
      res.status(400).json({ error: status });
      return;
    }

    if (status === 'bookmark already exists') {
      res.status(409).json({ error: status });
      return;
    }

    const titleResult = await pool.query<{
      title_id: string;
      primary_title: string;
    }>(
      `SELECT BTRIM(title_id) AS title_id, primary_title
       FROM title
       WHERE BTRIM(title_id) = $1`,
      [titleId]
    );

    const savedTitle = titleResult.rows[0];

    const bookmarkUrl =
      `/api/users/${userId}/title-bookmarks/${titleId}`;

    res
      .status(201)
      .location(bookmarkUrl)
      .json({
        url: bookmarkUrl,
        title: {
          url: `/api/titles/${savedTitle.title_id}`,
          primary_title: savedTitle.primary_title
        }
      });
  } catch (error) {
    next(error);
  }
});
// Create a bookmark for a person.
usersRouter.post('/:id/person-bookmarks', async (req, res, next) => {
  try {
    const userId = Number(req.params.id);
    const { person } = req.body ?? {};

    if (
      typeof person !== 'string' ||
      !/^\/api\/persons\/[a-zA-Z0-9]+$/.test(person)
    ) {
      res.status(400).json({ error: 'Invalid person URL' });
      return;
    }

    const personId = person.split('/').pop()!;

    const result = await pool.query<{ status: string }>(
      'SELECT Create_person_bookmark($1, $2) AS status',
      [userId, personId]
    );

    const status = result.rows[0].status;

    if (status === 'person not found' || status === 'user not found') {
      res.status(400).json({ error: status });
      return;
    }

    if (status === 'bookmark already exists') {
      res.status(409).json({ error: status });
      return;
    }

    const personResult = await pool.query<{
      person_id: string;
      primary_name: string;
    }>(
      `SELECT BTRIM(person_id) AS person_id, primary_name
       FROM person
       WHERE BTRIM(person_id) = $1`,
      [personId]
    );

    const savedPerson = personResult.rows[0];

    const bookmarkUrl =
      `/api/users/${userId}/person-bookmarks/${personId}`;

    res
      .status(201)
      .location(bookmarkUrl)
      .json({
        url: bookmarkUrl,
        person: {
          url: `/api/persons/${savedPerson.person_id}`,
          primary_name: savedPerson.primary_name
        }
      });
  } catch (error) {
    next(error);
  }
});
// Delete a title bookmark.
usersRouter.delete('/:id/title-bookmarks/:tconst', async (req, res, next) => {
  try {
    const userId = Number(req.params.id);
    const titleId = req.params.tconst;

    const result = await pool.query<{ status: string }>(
      'SELECT Delete_title_bookmark($1, $2) AS status',
      [userId, titleId]
    );

    if (result.rows[0].status === 'bookmark not found') {
      res.status(404).json({ error: 'Bookmark not found' });
      return;
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
// Delete a person bookmark.
usersRouter.delete('/:id/person-bookmarks/:nconst', async (req, res, next) => {
  try {
    const userId = Number(req.params.id);
    const personId = req.params.nconst;

    const result = await pool.query<{ status: string }>(
      'SELECT Delete_person_bookmark($1, $2) AS status',
      [userId, personId]
    );

    if (result.rows[0].status === 'bookmark not found') {
      res.status(404).json({ error: 'Bookmark not found' });
      return;
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
