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
      <br><strong>Film Clubs</strong> · Preview genre communities and suggested friends using sample data.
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
4. In Supabase Auth, add your app origins to the redirect allow list. Include the exact local address, such as `http://localhost:5173`, and your deployed URL.

If Google sign-in cannot reach the service, check that the Supabase project is active and that both public settings belong to the same project.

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

### Deployment

Set the same public environment variables on the host before building, then serve `dist/`. On Vercel, [vercel.json](vercel.json) routes deep links back to the app so refreshing a movie page works.

---

Maintained by [Geeky-ash](https://github.com/Geeky-ash) · [Report an issue](https://github.com/Geeky-ash/CineSwipe-App/issues)

This product uses the TMDB API but is not endorsed or certified by TMDB.
