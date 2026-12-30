export function mutual(films, first, second) {
  return films.filter(film=>first[film.id]===true && second[film.id]===true);
}

export function pendingFilms(films, votes) {
  return films.filter(film=>!Object.hasOwn(votes,film.id));
}

export function matchId(value) {
  return /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value || '');
}
