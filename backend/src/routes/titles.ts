import { Router } from 'express';
import { readPageParams, makePage } from '../paging.js';
import { searchTitles, getSimilarMovies, titleExists, type SearchMode} from '../data/titles.js';
import { toTitleSearchItem } from '../mappers/titles.js';
import { getPopularActors } from '../data/persons.js';
import { getTitleById } from '../data/titleDetails.js';

export const titlesRouter = Router();

const MODES: SearchMode[] = ['weighted', 'best', 'exact'];

// GET /api/titles?q=â€¦&q=â€¦&mode=weighted|best|exact   200 | 400
titlesRouter.get('/', async (req, res) => {
  // q may be repeated: ?q=adams&q=mads mikkelsen
  const raw = req.query.q;
  const list = Array.isArray(raw) ? raw : raw === undefined ? [] : [raw];
  const keywords = list.map(k => String(k).trim()).filter(k => k.length > 0);
  if (keywords.length === 0) {
    return res.status(400).json({ error: 'Query parameter q is required' });
  }

  const mode = String(req.query.mode ?? 'weighted') as SearchMode;
  if (!MODES.includes(mode)) {
    return res.status(400).json({ error: 'Unknown mode' });
  }

  const params = readPageParams(req.query);
  const rows = await searchTitles(mode, keywords, params.limit, params.offset);
  res.json(makePage(rows.map(toTitleSearchItem), params, req.originalUrl));
});


// GET /api/titles/{tconst} - Title Details
titlesRouter.get('/:tconst', async (req, res, next) => {
  try {
    const title = await getTitleById(req.params.tconst);

    if (!title) {
      return res.status(404).json({ error: 'No such title' });
    }

    res.json({
      url: `/api/titles/${title.title_id}`,
      type: title.type,
      primary_title: title.primary_title,
      original_title: title.original_title,
      is_adult: title.is_adult,
      start_year: title.start_year === null ? null : Number(title.start_year),
      end_year: title.end_year === null ? null : Number(title.end_year),
      runtime: title.runtime,
      plot: title.plot,
      poster: title.poster,
      genres: title.genres,
      avg_rating: title.avg_rating === null ? null : Number(title.avg_rating),
      votes: title.votes,
      similar: `/api/titles/${title.title_id}/similar`,
      actors: `/api/titles/${title.title_id}/actors`
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/titles/{tconst}/similar   200 | 404   similar titles (1-D.9)
titlesRouter.get('/:tconst/similar', async (req, res) => {
    const { tconst } = req.params;
    if (!(await titleExists(tconst))) {
      return res.status(404).json({ error: 'No such title' });
    }
    const params = readPageParams(req.query);
    const rows = await getSimilarMovies(tconst, params.limit + 1, params.offset);
    res.json(makePage(rows.map(r => ({
      url: `/api/titles/${r.title_id}`,
      primary_title: r.primary_title,
      similarity_score: r.similarity_score,
    })), params, req.originalUrl));
  });
  
  // GET /api/titles/{tconst}/actors   200 | 404   popular actors (1-D.8)
  titlesRouter.get('/:tconst/actors', async (req, res) => {
    const { tconst } = req.params;
    if (!(await titleExists(tconst))) {
      return res.status(404).json({ error: 'No such title' });
    }
    const params = readPageParams(req.query);
    const rows = await getPopularActors(tconst, params.limit + 1, params.offset);
    res.json(makePage(rows.map(r => ({
      url: `/api/persons/${r.person_id}`,
      primary_name: r.primary_name,
      // numeric comes back from pg as a string; a person without a rating stays null (2-C.4)
      name_rating: r.name_rating === null ? null : Number(r.name_rating),
    })), params, req.originalUrl));
  });