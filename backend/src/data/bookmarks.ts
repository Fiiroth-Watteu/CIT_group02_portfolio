import { pool } from '../db.js';

export interface bookmarks {
    user_id: number;
    bookmarked_id: string;
}

export async function getBookmarks(user: number, limit: number, offset: number): Promise<bookmarks[]>{
    const result = await pool.query<bookmarks>(
        `SELECT * FROM Get_bookmarks($1, $2, $3)`, [user, limit, offset]
    );
    return result.rows;
}

export interface ResultString {
    message: string;
}

export async function bookmarkTitle(user: number, title: string): Promise<ResultString[]>{
    const result = await pool.query<ResultString>(
        `SELECT create_title_bookmark($1, $2)`, [user, title]
    );

    return result.rows;
}

export async function deleteBookmarkTitle(user: number, title: string): Promise<ResultString[]>{
    const result = await pool.query<ResultString>(
        `SELECT delete_title_bookmark($1, $2)`, [user, title]
    );

    return result.rows;
}

export async function bookmarkPerson(user: number, person: string): Promise<ResultString[]>{
    const result = await pool.query<ResultString>(
        `SELECT create_person_bookmark($1, $2)`, [user, person]
    );

    return result.rows;
}

export async function deleteBookmarkPerson(user: number, person: string): Promise<ResultString[]>{
    const result = await pool.query<ResultString>(
        `SELECT delete_person_bookmark($1, $2)`, [user, person]
    );

    return result.rows;
}
// Get a user's bookmarked titles with pagination.
export async function getTitleBookmarks(
  userId: number,
  limit: number,
  offset: number
): Promise<TitleBookmarkRow[]> {
  const result = await pool.query<TitleBookmarkRow>(
    `SELECT
       BTRIM(t.title_id) AS title_id,
       t.primary_title
     FROM title_bookmark tb
     JOIN title t ON t.title_id = tb.title_id
     WHERE tb.user_id = $1
     ORDER BY BTRIM(t.title_id)
     LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );

  return result.rows;
}

export interface PersonBookmarkRow {
  person_id: string;
  primary_name: string;
}

// Get a user's bookmarked persons with pagination.
export async function getPersonBookmarks(
  userId: number,
  limit: number,
  offset: number
): Promise<PersonBookmarkRow[]> {
  const result = await pool.query<PersonBookmarkRow>(
    `SELECT
       BTRIM(p.person_id) AS person_id,
       p.primary_name
     FROM person_bookmark pb
     JOIN person p ON p.person_id = pb.person_id
     WHERE pb.user_id = $1
     ORDER BY BTRIM(p.person_id)
     LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );

  return result.rows;
}

export interface TitleBookmarkRow {
  title_id: string;
  primary_title: string;
}
