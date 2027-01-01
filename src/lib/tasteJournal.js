import { readSetting, remember } from './discovery.js';

export function journal(uid, movie, rating) {
  const key='journal.'+uid;
  const rows=readSetting(key,[]).filter(row=>row.id!==movie.id);
  if(rating) rows.push({id:movie.id,title:movie.title,rating,at:Date.now(),
    genres:movie.genre_ids || movie.genres?.map(g=>g.id) || [],
    countries:movie.origin_country?.length ? movie.origin_country : movie.production_countries?.map(c=>c.iso_3166_1) || []});
  remember(key,rows);
}
export function summary(history,journal,start=0,end=Infinity) {
  const within=row=>row.at>=start && row.at<end;
  const liked=history.filter(within).filter(row=>row.direction>0);
  const rated=journal.filter(within);
  const stamps=[...new Set(rated.flatMap(row=>row.countries))].sort();
  const genres=new Map();
  for(const movie of [...new Map([...liked,...rated].map(m=>[m.id,m])).values()]){
    if(movie.rating && movie.rating<6) continue;
    for(const id of movie.genres) genres.set(id,[...(genres.get(id)||[]),movie.title]);
  }
  return {liked,rated,stamps,genres:[...genres].sort((a,b)=>b[1].length-a[1].length)};
}
export function restoreDeck(state,filter,now) {
  if(state?.filter===filter && state.until>now && Array.isArray(state.movies)) return state;
  return {movies:[],page:1};
}
export function comparison(a,b){
  if(!/^[01]{5}$/.test(a)||!/^[01]{5}$/.test(b)) return null;
  return [...a].filter((v,i)=>v===b[i]).length*20;
}
export function dayIndex(day,size){
  return [...day].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0)%size;
}
