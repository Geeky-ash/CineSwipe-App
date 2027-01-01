import { discoverParams } from '../lib/discovery.js';

async function get(path, query, signal) {
  const key = import.meta.env?.VITE_TMDB_API_KEY;
  if (!key) throw Error('Movie catalogue unavailable');
  const params = new URLSearchParams(query);
  params.set('api_key', key);
  const response = await fetch('https://api.themoviedb.org/3/' + path + '?' + params, { signal });
  if (!response.ok) throw Error('Catalogue request failed');
  return response.json();
}

export function discoverPage(filters, mood, page, signal) {
  return get('discover/movie', discoverParams(filters, mood, page), signal);
}

export function filmInfo(id,signal) {
  return get('movie/'+Number(id),{},signal);
}

export function watchProviders(id, signal) {
  return get('movie/' + Number(id) + '/watch/providers', {}, signal);
}

export async function catalogueList(path, params, signal) {
  const data = await get(path, params, signal);
  if (!Array.isArray(data.results)) throw Error('Missing catalogue results');
  return data.results;
}
