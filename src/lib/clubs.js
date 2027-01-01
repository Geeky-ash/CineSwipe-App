import { matchId } from './match.js';

export function returnPath(search) {
  const params = new URLSearchParams(search);
  if(matchId(params.get('night'))) return '/night/'+params.get('night');
  const room = params.get('match');
  if (matchId(room)) return '/match/' + room;
  const movie = params.get('movie');
  if (/^[1-9]\d{0,9}$/.test(movie)) return '/movie/' + movie;
  const club = params.get('club');
  if (club === 'all') return '/clubs';
  return matchId(club) ? '/clubs?club=' + club : '/';
}

export function clubFields(name, description) {
  const title = name.trim().replace(/\s+/g, ' ');
  const about = description.trim();
  if (title.length < 3 || title.length > 50 || !about || about.length > 240) return null;
  return { title, about };
}

export function clubList(clubs, memberships, sizes, term, mine) {
  const joined = new Set(memberships.map(row => row.club));
  const counts = new Map(sizes.map(row => [row.club, row.members]));
  const search = term.trim().toLowerCase();
  return clubs.filter(c => (!mine || joined.has(c.id)) &&
    (c.name + ' ' + c.description).toLowerCase().includes(search))
    .map(c => ({ ...c, joined: joined.has(c.id), count: counts.get(c.id) ?? 0 }));
}
