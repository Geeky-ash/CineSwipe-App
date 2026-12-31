export function scoreLabel(score, count) {
  if (!Number.isInteger(count) || count < 1 || !Number.isFinite(score) || score < 1 || score > 10) return null;
  return score.toFixed(1);
}

export function memberScore(row) {
  return row.score10 ?? row.rating * 2;
}

export function ratingFields(value) {
  if (!Number.isInteger(value) || value < 1 || value > 10) throw new RangeError('Choose 1 to 10');
  return {score10:value, rating:Math.ceil(value/2)};
}

// Each synopsis is a paraphrase of the linked review. Match by IMDb ID, never by title.
const ebert = 'Roger Ebert';
const seitz = 'Matt Zoller Seitz';
const gupta = 'Shubhra Gupta';
const byFilm = new Map([
  ['tt1375666',[ebert,'inception-2010','Ebert admires how Nolan makes the audience navigate a puzzle as intricate as the ones his characters build.']],
  ['tt0816692',[seitz,'interstellar-2014','Seitz questions how much of the suspense comes from the drama and how much comes from the sheer volume of the score.']],
  ['tt0468569',[ebert,'the-dark-knight-2008','Ebert sees a tragedy in Batman’s moral choices, a rare achievement for a superhero film.']],
  ['tt15398776',[seitz,'oppenheimer-film-review-2023','Seitz finds the greatest spectacle in close-ups of people reckoning with the consequences of their work.']],
  ['tt0111161',[ebert,'the-shawshank-redemption-1994','For Ebert, the slow development of a prison friendship gives the film its emotional power.']],
  ['tt0137523',[ebert,'fight-club-1999','Ebert objects to the seductive way the film presents violence as a path to freedom.']],
  ['tt6751668',['Brian Tallerico','parasite-movie-review-2019','Tallerico admires the precision of Bong’s filmmaking and the tension between its comic pleasures and its portrait of inequality.']],
  ['tt8178634',['Simon Abrams','rrr-movie-review-2022','Abrams explores how Rajamouli turns a fictional friendship between revolutionaries into a spectacle of resistance.']],
  ['tt0068646',[ebert,'the-godfather-1972','Ebert focuses on the everyday feuds and family obligations beneath the power of the Corleones.']],
  ['tt0133093',[ebert,'the-matrix-1999','Ebert loves the visual invention but finds the final battles less interesting than the questions the film raises about reality.']],
  ['tt0848228',[ebert,'the-avengers-2012','Ebert considers the storytelling challenge of bringing so many established heroes into a single adventure.']],
  ['tt0499549',[ebert,'avatar-2009','Ebert compares his surprise at discovering Cameron’s world to his first encounter with Star Wars.']],
  ['tt5074352',[gupta,'dangal-movie-review-aamir-khan-sakshi-tanwar-star-rating-4438873/','Gupta credits Aamir Khan’s commitment to the story for keeping the focus on the wrestlers’ journey.']],
  ['tt15354916',[gupta,'jawan-movie-review-shah-rukh-khan-nayanthara-vijay-sethupathi-8928715/','Gupta notes a dip in pace after the opening hour but finds the mix of spectacle and politics compelling.']],
]);

export function criticFor(id) {
  const entry = byFilm.get(id);
  if (!entry) return null;
  const [critic,slug,summary] = entry;
  const indian = critic===gupta;
  return { critic,summary,outlet:indian?'The Indian Express':'RogerEbert.com',
    url:(indian?'https://indianexpress.com/article/entertainment/movie-review/':'https://www.rogerebert.com/reviews/')+slug };
}

export function externalReviews(movie) {
  if (/^tt\d{7,10}$/.test(movie.imdb_id)) return 'https://www.imdb.com/title/'+movie.imdb_id+'/externalreviews/';
  return 'https://www.rottentomatoes.com/search?search='+encodeURIComponent(movie.title);
}
