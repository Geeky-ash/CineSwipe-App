import { useNavigate, useLocation } from 'react-router-dom';

const TABS = [
  { path: '/',         icon: 'swipe',        label: 'Swipe' },
  { path: '/discover', icon: 'explore',      label: 'Discover' },
  { path: '/cinesnaps', icon: 'movie', label: 'Snaps' },
  { path: '/clubs',    icon: 'movie_filter',  label: 'Film Clubs' },
  { path: '/profile',  icon: 'person',       label: 'Profile' },
];

export default function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <nav
      className="app-bottom-nav fixed lg:hidden bottom-0 left-0 right-0 z-50"
      aria-label="Main navigation"
    >
      <div className="app-bottom-inner flex justify-around items-center">
        {TABS.map((tab) => {
          const active =
            tab.path === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(tab.path) || (tab.path==='/discover'&&location.pathname==='/play') ||
                (tab.path==='/clubs'&&/^\/(match|night)(\/|$)/.test(location.pathname));

          return (
            <button
              key={tab.path}
              onClick={() => navigate(tab.path)}
              aria-current={active ? "page" : undefined}
              className="app-tab relative flex flex-col items-center justify-center gap-1 flex-1 min-w-0 transition-colors"
            >
              {/* Icon */}
              <span
                className={`material-symbols-outlined relative z-10 transition-all duration-200 ${
                  active ? 'filled text-[21px]' : 'text-[21px]'
                }`}
                style={{
                  color: active
                    ? 'var(--color-primary)'         /* #ff8aa9 */
                    : 'var(--color-on-surface-variant)',
                }}
              >
                {tab.icon}
              </span>

              {/* Label */}
              <span
                className={`relative z-10 text-[10px] leading-tight font-semibold transition-colors duration-200 ${
                  active ? 'text-primary' : 'text-on-surface-variant'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
