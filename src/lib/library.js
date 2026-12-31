import { memberScore } from './ratings.js';

export function libraryItems(rows, term, order) {
  const needle = term.trim().toLowerCase();
  const title = row => row.title || row.name || '';
  const items = rows.filter(row => [title(row), row.body || ''].some(value => value.toLowerCase().includes(needle)));
  if (order === 'title') return items.sort((a,b) => title(a).localeCompare(title(b), undefined, { numeric:true }));
  if (order === 'score') return items.sort((a,b) => memberScore(b) - memberScore(a));
  // Library queries return newest first.
  return order === 'oldest' ? items.reverse() : items;
}

export function libraryExport(movies, actors, reviews) {
  return {
    watchlist: movies.map(({movie_id,title,created_at}) => ({movie_id,title,created_at})),
    actors: actors.map(({actor_id,name,created_at}) => ({actor_id,name,created_at})),
    reviews: reviews.map(row => ({movie_id:row.movie_id,title:row.title,score:memberScore(row),review:row.body,created_at:row.created_at})),
  };
}
