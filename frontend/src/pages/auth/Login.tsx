import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('customer@example.com');
  const [password, setPassword] = useState('Password@123');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await login(email, password);
      if (user.role === 'ORGANISER') navigate('/organiser/dashboard');
      else if (user.role === 'ADMIN') navigate('/admin/venues/new');
      else navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto mt-20 px-6">
      <h1 className="font-display text-4xl text-gold mb-6 text-center tracking-wide">Log In</h1>
      <form onSubmit={handleSubmit} className="space-y-4 bg-marquee/60 border border-white/10 rounded-2xl p-8">
        {error && <p className="text-seatBooked text-sm">{error}</p>}
        <div>
          <label className="text-xs uppercase tracking-wide text-stub/60">Email</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required
            className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-gold" />
        </div>
        <div>
          <label className="text-xs uppercase tracking-wide text-stub/60">Password</label>
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required
            className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-gold" />
        </div>
        <button disabled={loading} className="w-full bg-gold text-ink font-semibold py-2.5 rounded-lg hover:opacity-90 disabled:opacity-50">
          {loading ? 'Logging in...' : 'Log In'}
        </button>
        <p className="text-xs text-stub/50 text-center">
          Demo accounts (seeded): admin@example.com · organiser@example.com · customer@example.com — password: Password@123
        </p>
        <p className="text-sm text-center text-stub/70">
          No account? <Link to="/register" className="text-gold hover:underline">Sign up</Link>
        </p>
      </form>
    </div>
  );
}
