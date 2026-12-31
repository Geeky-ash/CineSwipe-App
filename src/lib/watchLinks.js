// These are destinations, never evidence of availability. Only show TMDB's regional offers.
const inceptionIndia = {
  hotstar: 'https://www.hotstar.com/in/movies/inception/1971000530',
  netflix: 'https://www.netflix.com/title/70131314',
  prime: 'https://www.primevideo.com/detail?gti=amzn1.dv.gti.04a9f72c-f9c8-c4d1-f97b-6d7ad986a51f',
  apple: 'https://tv.apple.com/in/movie/inception/umc.cmc.6loas01ow0w4lkatxxloz7a6e',
};

const providers = new Map([
  [8,'netflix'],[1796,'netflix'],[119,'prime'],[9,'prime'],[10,'prime'],[2100,'prime'],
  [2336,'hotstar'],[122,'hotstar'],[2,'apple'],[350,'apple'],[337,'disney'],
  [3,'google'],[192,'youtube'],[232,'zee5'],[237,'sony'],[283,'crunchyroll'],
  [11,'mubi'],[15,'hulu'],[1899,'max'],[531,'paramount'],[386,'peacock'],
]);

const names = {
  netflix:'netflix', netflixstandardwithads:'netflix', netflixbasicwithads:'netflix',
  jiohotstar:'hotstar', hotstar:'hotstar', disneyplushotstar:'hotstar',
  amazonprimevideo:'prime', amazonvideo:'prime', amazonprimevideowithads:'prime',
  appletv:'apple', appletvstore:'apple', appletvplus:'apple', disneyplus:'disney',
  googleplaymovies:'google', youtube:'youtube', sonyliv:'sony', zee5:'zee5',
  mxplayer:'mx', amazonmxplayer:'mx', lionsgateplay:'lionsgate', sunnxt:'sun',
  aha:'aha', hoichoi:'hoichoi', manoramamax:'manorama', erosnow:'eros',
  jiocinema:'hotstar', tataplay:'tata', tataplaybinge:'tata', airtelxstreamplay:'airtel',
  hungamaplay:'hungama', voot:'hotstar', shemaroome:'shemaroo',
  mubi:'mubi', max:'max', hbomax:'max', hulu:'hulu', paramountplus:'paramount',
  crunchyroll:'crunchyroll', peacock:'peacock', peacockpremium:'peacock', tubitv:'tubi',
  tubi:'tubi', plutotv:'pluto', plex:'plex', fandangoathome:'vudu',
  rakutentv:'rakuten', skygo:'sky', nowtv:'now', bbciplayer:'bbc', itvx:'itv',
  crave:'crave', stan:'stan', binge:'binge', canalplus:'canal', wow:'wow',
  curiositystream:'curiosity', criterionchannel:'criterion', starz:'starz', shudder:'shudder',
};

const homes = {
  hotstar:'www.hotstar.com/in', zee5:'www.zee5.com', sony:'www.sonyliv.com',
  mx:'www.mxplayer.in', lionsgate:'www.lionsgateplay.com', sun:'www.sunnxt.com',
  aha:'www.aha.video', hoichoi:'www.hoichoi.tv', manorama:'www.manoramamax.com',
  eros:'erosnow.com', tata:'www.tataplaybinge.com', airtel:'www.airtelxstream.in',
  hungama:'www.hungama.com', shemaroo:'www.shemaroome.com', disney:'www.disneyplus.com',
  hulu:'www.hulu.com', max:'www.hbomax.com', paramount:'www.paramountplus.com',
  peacock:'www.peacocktv.com', pluto:'pluto.tv', plex:'watch.plex.tv',
  vudu:'athome.fandango.com', rakuten:'www.rakuten.tv', sky:'www.sky.com',
  now:'www.nowtv.com', itv:'www.itv.com', crave:'www.crave.ca', stan:'www.stan.com.au',
  binge:'binge.com.au', canal:'www.canalplus.com', wow:'www.wowtv.de',
  curiosity:'curiositystream.com', criterion:'www.criterionchannel.com',
  starz:'www.starz.com', shudder:'www.shudder.com',
};

const identifiers = {
  netflix:['P1874',/^\d{6,10}$/, id=>'https://www.netflix.com/title/'+id],
  hotstar:['P11049',/^\d{7,14}$/, id=>'https://www.hotstar.com/'+id],
  prime:['P14440',/^[A-Z0-9]{26}$/, id=>'https://www.primevideo.com/detail/'+id],
  apple:['P9586',/^umc\.cmc\.[a-z0-9]{22,25}$/, (id,cc)=>'https://tv.apple.com/'+cc+'/movie/'+id],
  disney:['P7595',/^[A-Za-z0-9]{10,16}$/, id=>'https://www.disneyplus.com/movies/wd/'+id],
};

// Read only non-deprecated identifier claims. Never accept an external URL from a claim.
export function titleIds(entity, movie) {
  const values = property => (entity?.claims?.[property] || [])
    .filter(s=>s.rank!=='deprecated').map(s=>s.mainsnak?.datavalue?.value);
  const tmdb = values('P4947');
  const imdb = values('P345');
  if (tmdb.length && !tmdb.includes(String(movie.id))) return {};
  if (movie.imdb_id && imdb.length && !imdb.includes(movie.imdb_id)) return {};
  const ids = {};
  for (const [key,[property,pattern]] of Object.entries(identifiers)) {
    const matches = [...new Set(values(property).filter(v=>typeof v==='string' && pattern.test(v)))];
    if (matches.length===1) ids[key]=matches[0];
  }
  return ids;
}

export async function loadTitleIds(movie,signal) {
  const id = movie.external_ids?.wikidata_id;
  if (!/^Q[1-9]\d*$/.test(id)) return {};
  const url = 'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&origin=*&ids='+id;
  const response = await fetch(url,{signal,referrerPolicy:'no-referrer',credentials:'omit'});
  if (!response.ok) return {};
  const data = await response.json();
  return titleIds(data.entities?.[id],movie);
}

export function watchLink(service,movie,region,ids={}) {
  const name = service.provider_name.toLowerCase().replaceAll('+','plus').replace(/[^a-z0-9]/g,'');
  const key = providers.get(service.provider_id) || (Object.hasOwn(names,name) && names[name]);
  if (!key || !/^[A-Z]{2}$/.test(region)) return null;
  const cc = region.toLowerCase();
  const known = movie.id===27205 && region==='IN' && inceptionIndia[key];
  if (known) return {url:known,action:'Movie'};
  const spec = identifiers[key];
  if (spec && spec[1].test(ids[key] || '')) return {url:spec[2](ids[key],cc),action:'Movie'};
  const title = encodeURIComponent(movie.title);
  const searches = {
    netflix:'https://www.netflix.com/search?q='+title,
    prime:'https://www.primevideo.com/search/ref=atv_nb_sr?phrase='+title,
    apple:'https://tv.apple.com/'+cc+'/search?term='+title,
    google:'https://play.google.com/store/search?c=movies&q='+title,
    youtube:'https://www.youtube.com/results?search_query='+title+'%20movie',
    crunchyroll:'https://www.crunchyroll.com/search?q='+title,
    mubi:'https://mubi.com/search?query='+title,
    tubi:'https://tubitv.com/search/'+title,
    bbc:'https://www.bbc.co.uk/iplayer/search?q='+title,
  };
  if (searches[key]) return {url:searches[key],action:'Search'};
  return homes[key] ? {url:'https://'+homes[key],action:'Open'} : null;
}
