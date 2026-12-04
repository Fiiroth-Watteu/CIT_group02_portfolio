import { Router } from 'express';
import { pool } from '../db.js';
import { verifyPassword } from '../auth/crypto.js';
import { createToken } from '../auth/token.js';

export const tokenRouter = Router();

// Login and create an authentication token.
tokenRouter.post('/', async (req, res, next) => {
  try {
    const { username, password } = req.body ?? {};

    if (
      typeof username !== 'string' ||
      typeof password !== 'string' ||
      !username.trim() ||
      !password
    ) {
      res.status(400).json({ error: 'Username and password are required' });
      return;
    }

    const result = await pool.query<{
      user_id: number;
      password_hash: string;
      salt: string | null;
    }>(
      `SELECT user_id, password_hash, salt
       FROM users
       WHERE username = $1`,
      [username.trim()]
    );

    const user = result.rows[0];

    if (
      !user ||
      !user.salt ||
      !(await verifyPassword(password, user.salt, user.password_hash))
    ) {
      res.status(401).json({ error: 'Invalid username or password' });
      return;
    }

    const token = createToken(user.user_id);

    res.json({
      token,
      user: `/api/users/${user.user_id}`
    });
  } catch (error) {
    next(error);
  }
});