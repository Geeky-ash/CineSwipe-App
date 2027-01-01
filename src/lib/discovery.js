export const defaults = { language: '', genre: '', year: '', rating: '', runtime: '' };

export function discoverParams(filters, moods, page) {
  const params = new URLSearchParams({
    page, sort_by: 'popularity.desc', include_adult: 'false', 'vote_count.gte': '10',
  });
  const fields = {
    with_original_language: filters.language,
    with_genres: filters.genre || moods?.join('|'),
    primary_release_year: filters.year,
    'vote_average.gte': filters.rating,
    'with_runtime.lte': filters.runtime,
    'with_runtime.gte': filters.runtime ? 1 : '',
  };
  for (const [name, value] of Object.entries(fields)) if (value) params.set(name, value);
  return params;
}

export function rankMovies(movies, history) {
  const weights = new Map();
  for (const { genres, direction, rating } of history) {
    for (const genre of genres) {
      weights.set(genre, (weights.get(genre) || 0) + (rating ? (rating - 5.5) * 0.8 : direction > 0 ? 2 : -1));
    }
  }
  function score(movie) {
    const genres = movie.genre_ids || [];
    return genres.reduce((sum, id) => sum + (weights.get(id) || 0), 0) / (genres.length || 1);
  }
  return [...movies].sort((a, b) => score(b) - score(a));
}

export function newMovies(batch, seen) {
  const result = [];
  for (const film of batch) {
    if (seen.has(film.id) || !film.poster_path || film.adult) continue;
    result.push(film);
    seen.add(film.id);
  }
  return result;
}

export function readSetting(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

export function remember(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Private browsing */ }
}

export function feedback() {
  if (readSetting('cine.haptics', true) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    navigator.vibrate?.(12);
  }
}

export function providerGroups(data, region) {
  const offers = data.results?.[region];
  if (!offers) return [];
  return Object.entries({ flatrate: 'Subscription', free: 'Free', ads: 'With ads', rent: 'Rent', buy: 'Buy' })
    .filter(([type]) => Array.isArray(offers[type]))
    .map(([type,label]) => ({label,services:offers[type].filter(s =>
      Number.isInteger(s?.provider_id) && typeof s.provider_name==='string' && s.provider_name.trim())}))
    .filter(group => group.services.length);
}

export const countries = { IN:'India', US:'USA', GB:'UK', CA:'Canada', AU:'Australia', DE:'Germany',
  FR:'France', JP:'Japan', AE:'UAE', BR:'Brazil', SG:'Singapore', NZ:'New Zealand' };

export function streamingShelves(services, region) {
  const order = [8, 2336, 119, 9, 283, 237, 232, 337, 350, 11, 1899, 15];
  return order.map(id => services.find(s => s.provider_id === id))
    .filter(Boolean).slice(0, 6).map(service => ({
      title: 'On ' + service.provider_name,
      logo: service.logo_path,
      params: { watch_region: region, with_watch_providers: service.provider_id,
        with_watch_monetization_types: 'flatrate', sort_by: 'popularity.desc', include_adult: false },
    }));
}
