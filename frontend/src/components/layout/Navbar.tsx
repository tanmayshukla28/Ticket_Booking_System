import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Ticket, LogOut } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <nav className="border-b border-white/10 bg-ink/95 backdrop-blur sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-display text-2xl tracking-wide text-gold">
          <Ticket size={22} /> MarqueeBook
        </Link>
        <div className="flex items-center gap-6 text-sm">
          <Link to="/" className="hover:text-gold">Browse</Link>
          {user?.role === 'CUSTOMER' && <Link to="/my-bookings" className="hover:text-gold">My Bookings</Link>}
          {user?.role === 'ORGANISER' && <Link to="/organiser/dashboard" className="hover:text-gold">Dashboard</Link>}
          {user?.role === 'ORGANISER' && <Link to="/organiser/events/new" className="hover:text-gold">New Event</Link>}
          {user?.role === 'ADMIN' && <Link to="/admin/venues/new" className="hover:text-gold">New Venue</Link>}
          {user ? (
            <button onClick={handleLogout} className="flex items-center gap-1 text-stub/70 hover:text-seatBooked">
              <LogOut size={16} /> {user.name}
            </button>
          ) : (
            <>
              <Link to="/login" className="hover:text-gold">Log in</Link>
              <Link to="/register" className="bg-gold text-ink px-4 py-1.5 rounded-full font-semibold hover:opacity-90">Sign up</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
