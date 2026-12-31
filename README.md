<p align="center"><img src="public/brand-mark.png" width="112" height="112" alt="CineSwipe logo – film, play and swipe" /></p>
<h1 align="center">CineSwipe</h1>

<p align="center">
  <strong>What are we watching tonight?</strong><br>
  Pick a mood, swipe through films and keep a shortlist for movie night.
</p>

<p align="center">
  <a href="https://cine-swipe-app.vercel.app/"><strong>Open CineSwipe ↗</strong></a>
  &nbsp; · &nbsp; <a href="#screenshots">Screenshots</a>
  &nbsp; · &nbsp; <a href="#run-locally">Run locally</a>
  &nbsp; · &nbsp; <a href="#development">Development</a>
</p>

[![CineSwipe showing a Spider-Man movie card, the skip, save and details buttons, and the library sidebar](docs/screenshots/swipe.jpg)](https://cine-swipe-app.vercel.app/)

<p align="center">
  <strong>← Skip</strong> &nbsp;&nbsp; · &nbsp;&nbsp; <strong>ⓘ See details</strong> &nbsp;&nbsp; · &nbsp;&nbsp; <strong>Save →</strong>
</p>

Browse as a guest or sign in with Google or email to keep a personal watchlist and save actors. Drag a card with your mouse, flick it on a touchscreen, or use the buttons at the bottom of the card.

## Pick a film together

| In the app | What to try |
| --- | --- |
| Swipe | Narrow the deck by language, genre, release year, runtime or rating. Undo a swipe or preview a trailer in place. |
| Movie details | Check subscription, free, rental and purchase options for your region. Availability comes from JustWatch via TMDB and may change. |
| Movie Match | Pass one phone between two players or privately share an invitation. Both players see their mutual likes. |
| Profile | Publish a handle and individual picks. Your saved movies and actors stay private. |
| Clubs | Join a discussion, follow a friend, browse their recommendations or post a 1-10 rating and review. |

The deck uses the last 100 choices stored in this browser for each account or guest. It loads the next page as the deck runs low. The installed web app caches the interface and up to 75 recent images for seven days. Discovery, accounts and community features require a connection.

## Screenshots

<table>
  <tr>
    <td colspan="2">
      <a href="docs/screenshots/discover.jpg"><img src="docs/screenshots/discover.jpg" width="100%" alt="Discover search, genre filters and five movie posters in Late Night Thrills"></a>
      <br><strong>Discover</strong> · Search by title, actor or director, or browse a collection like <em>Late Night Thrills</em>.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/details.jpg"><img src="docs/screenshots/details.jpg" width="100%" alt="Movie details showing the poster, director, runtime, genres and plot overview"></a>
      <br><strong>Movie details</strong> · Check the runtime, read the synopsis and explore the cast and reviews.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/clubs.jpg"><img src="docs/screenshots/clubs.jpg" width="100%" alt="Film Clubs preview showing Sci-Fi Seekers, Horror Hounds and other sample groups"></a>
      <br><strong>Film Clubs</strong> · Earlier preview of the clubs screen. The current version uses member discussions.
    </td>
  </tr>
</table>

<sub>These screenshots show the <a href="https://cine-swipe-app.vercel.app/">live demo</a>. The local swipe deck has updated controls and movie metadata. Open a gallery image for the full-size view.</sub>

**Want to narrow it down?** Use **Choose mood** on the swipe page to filter the deck. Try **Feel-Good** for a lighter evening or **Spooky & Dark** for a thriller. Open [CineSnaps](https://cine-swipe-app.vercel.app/cinesnaps) to watch trailers before you decide.

## Run locally

Use Node.js 22 or later and npm. A [TMDB API key](https://www.themoviedb.org/settings/api) is enough to explore the movie catalogue as a guest.

```sh
git clone https://github.com/Geeky-ash/CineSwipe-App.git
cd CineSwipe-App
npm ci
```

Create `.env.local` beside `package.json`. Replace the first value with your TMDB v3 API key. Leave the Supabase values empty for guest browsing.

```dotenv
VITE_TMDB_API_KEY=your_tmdb_v3_api_key
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

```sh
npm run dev
```

Open [localhost:5173](http://localhost:5173) or the address printed by Vite. Restart the dev server whenever you change `.env.local`.

### Enable sign-in and saved lists

1. Fill in the Supabase project URL and its **publishable or anon key**. Vite exposes `VITE_` values to browsers. Keep service role keys and OAuth client secrets out of these variables.
2. Run [supabase_schema.sql](supabase_schema.sql) in the Supabase SQL editor. It creates `Watchlist` and `SavedActors` with owner-only access and unique indexes. For an existing database, back it up first and resolve duplicate user/movie or user/actor pairs before applying the indexes.
3. Enable the email and Google providers in Supabase Auth. For Google, register the callback URL shown by Supabase as an authorized redirect URI in your Google OAuth client.
4. In Supabase Auth, add your app origins to the redirect allow list. Include the exact local address, such as `http://localhost:5173`, your deployed URL, and `com.webdose.cineswipe://auth/callback` for the Android app.

If Google sign-in cannot reach the service, check that the Supabase project is active and that both public settings belong to the same project.

### Enable community features

After the saved-list schema, run [the community migration](supabase/migrations/202612300001_community.sql) once on a fresh project. Skip it if the community tables already exist. This creates four starter clubs. Verify access with two separate accounts before releasing changes to these policies.

- Anyone can read a published handle, bio, picks and reviews. Club discussions require membership.
- The first other signed-in account to accept a Movie Match link fills the second seat. Access expires after 24 hours. Ending an active room deletes both sets of votes. Expiry alone does not purge rows.
- Usage and error counts are opt-in and respect Do Not Track. Review totals in the Supabase SQL editor with `select day, event, total from public.cine_metrics order by day desc;`. These counters exclude titles, URLs and user IDs and are unsuitable for billing.

## Development

CineSwipe uses React, React Router, Vite, Tailwind CSS and Framer Motion. TMDB supplies movie data and artwork. Supabase handles accounts and saved lists.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `node --test` | Test swipe gestures, TMDB responses and Google sign-in handling |
| `npm run lint` | Check the source with ESLint |
| `npm run build` | Create the production bundle in `dist/` |
| `npm run preview` | Serve the latest production build locally |

### How the swipe deck works

[SwipeDeck.jsx](src/components/SwipeDeck.jsx) keeps the current card and the next two films ready. During a drag, motion values update the card position, tilt and labels without re-rendering the feed. At release, [swipe.js](src/lib/swipe.js) checks horizontal distance and velocity. A short, fast flick counts, while a mostly vertical gesture leaves the card in place.

[Feed.jsx](src/pages/Feed.jsx) advances the deck immediately and sends watchlist saves in the background. [Gesture tests](tests/swipe.test.js) cover both directions, short flicks, reversals and vertical movement.

### Where to watch

JustWatch via TMDB supplies the providers for the selected country. The app ignores the shared TMDB watch URL. **Movie** opens the provider's title page using a verified link or a provider identifier from Wikidata. **Search** opens that service's search results and **Open** goes to the provider homepage. Services without a known official destination appear as text. See [watchLinks.js](src/lib/watchLinks.js) for provider mappings.

### Movie ratings

Run [the movie score migration](supabase/migrations/202612310001_movie_scores.sql) after the community migration. Each account has one rating per movie. The CineSwipe mean includes all published scores, including ratings without text. Existing five-star votes count at twice their original value. TMDB audience scores and vote counts are shown separately.

[The critic index](src/lib/ratings.js) pairs an exact IMDb title ID with a byline, original article and short editorial summary. Verify these against the original publication before adding a review. Other titles link to external reviews or a title search. No critic score is inferred from review text.

### Film clubs

Apply [the club migration](supabase/migrations/202612300002_film_clubs.sql) after the community migration. Club names must be unique ignoring case and extra spaces. Each public profile can create ten clubs. Members see up to 25 posts per page. The latest page checks for new posts every 15 seconds while visible.

Owners can remove posts in their clubs. Review reports in Supabase using the administrator account. The site does not send automatic alerts. Reports disappear when the corresponding post is removed.

```sql
select p.club, p.id, count(*) as reports, max(r.created_at) as latest
from public.cine_reports r join public.cine_posts p on p.id = r.post
group by p.club, p.id order by latest desc;
```

### Android and installation

Use Node 22, JDK 21 and the Android SDK. Configure the same public environment variables as the web app. Run `npm run app:sync` to open Android Studio or `npm run android:debug` on Windows for a test APK. On macOS or Linux run `npm run android:sync`, then `cd android && bash gradlew :app:assembleDebug`. The debug APK is under `android/app/build/outputs/apk/debug/`. Use a separate private release key for store distribution.

Android Google sign-in opens the system browser for secure account selection, then returns to CineSwipe using the registered app callback. The app exchanges the authorization code locally using PKCE. Add the exact Android callback to the Supabase Auth redirect allow list; the Google OAuth provider callback remains the Supabase HTTPS callback. GitHub Actions produces a debug APK artifact for testing; it does not include production environment settings or the release signing key. Test an installed APK on a real Android device before publishing.

For the web app, visit the HTTPS site and choose **Install app** or **Add to Home Screen** in a supported browser.

### Deployment

[GitHub Actions](.github/workflows/verify.yml) runs the web checks, [three-account privacy tests](tests/community.sql) on disposable PostgreSQL and an Android debug build on pull requests and pushes to main. Vercel runs `npm run check` before publishing. This checks lint, tests and the production web build. The separate Android job uses no production credentials.

Set the same public environment variables on the host before building, then serve `dist/`. On Vercel, [vercel.json](vercel.json) routes deep links back to the app so refreshing a movie page works.

---

Maintained by [Geeky-ash](https://github.com/Geeky-ash) · [Report an issue](https://github.com/Geeky-ash/CineSwipe-App/issues)

This product uses the TMDB API but is not endorsed or certified by TMDB.
