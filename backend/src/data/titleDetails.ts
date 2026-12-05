import { pool } from '../db.js';

export interface TitleDetails {
  title_id: string;
  type: string | null;
  primary_title: string | null;
  original_title: string | null;
  is_adult: boolean | null;
  start_year: string | null;
  end_year: string | null;
  runtime: number | null;
  plot: string | null;
  poster: string | null;
  genres: string[];
  avg_rating: string | null;
  votes: number | null;
}

export async function getTitleById(
  titleId: string
): Promise<TitleDetails | null> {
  const result = await pool.query<TitleDetails>(
    `SELECT
       BTRIM(t.title_id) AS title_id,
       t."Type" AS type,
       t.primary_title,
       t.original_title,
       t.is_adult,
       NULLIF(BTRIM(t.start_year), '') AS start_year,
       NULLIF(BTRIM(t.end_year), '') AS end_year,
       t.runtime,
       t.plot,
       t.poster,
       COALESCE(
         (
           SELECT ARRAY_AGG(g.genre ORDER BY g.genre)
           FROM genre g
           WHERE g.title_id = t.title_id
         ),
         ARRAY[]::varchar[]
       ) AS genres,
       r.avg_rating,
       r.votes
     FROM title t
     LEFT JOIN ratings r
       ON r.title_id = t.title_id
     WHERE BTRIM(t.title_id) = $1
     LIMIT 1`,
    [titleId]
  );

  return result.rows[0] ?? null;
}