import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-2.5 py-1.5 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:px-3 ${
      isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="border-b border-slate-200 bg-white">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6"
      >
        <Link
          to={isAdmin ? '/admin' : '/'}
          className="text-lg font-bold tracking-tight text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          EventHub
        </Link>

        {isAuthenticated ? (
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-3">
            {!isAdmin && (
              <>
                <NavLink to="/" end className={linkClass}>
                  Events
                </NavLink>
                <NavLink to="/bookings" className={linkClass}>
                  My Bookings
                </NavLink>
              </>
            )}
            {isAdmin && (
              <NavLink to="/admin" className={linkClass}>
                Admin
              </NavLink>
            )}
            <span className="hidden text-sm text-slate-500 sm:inline">{user?.name}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:px-3"
            >
              Logout
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <NavLink to="/login" className={linkClass}>
              Sign in
            </NavLink>
            <NavLink
              to="/register"
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              Register
            </NavLink>
          </div>
        )}
      </nav>
    </header>
  );
}
