import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('CUSTOMER');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register(name, email, password, role);
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto mt-16 px-6">
      <h1 className="font-display text-4xl text-gold mb-6 text-center tracking-wide">Create Account</h1>
      <form onSubmit={handleSubmit} className="space-y-4 bg-marquee/60 border border-white/10 rounded-2xl p-8">
        {error && <p className="text-seatBooked text-sm">{error}</p>}
        <div>
          <label className="text-xs uppercase tracking-wide text-stub/60">Full Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required
            className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-gold" />
        </div>
        <div>
          <label className="text-xs uppercase tracking-wide text-stub/60">Email</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required
            className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-gold" />
        </div>
        <div>
          <label className="text-xs uppercase tracking-wide text-stub/60">Password</label>
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" minLength={8} required
            className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-gold" />
        </div>
        <div>
          <label className="text-xs uppercase tracking-wide text-stub/60">I am a</label>
          <select value={role} onChange={(e) => setRole(e.target.value)}
            className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-gold">
            <option value="CUSTOMER">Customer</option>
            <option value="ORGANISER">Organiser</option>
            <option value="ADMIN">Admin</option>
          </select>
        </div>
        <button disabled={loading} className="w-full bg-gold text-ink font-semibold py-2.5 rounded-lg hover:opacity-90 disabled:opacity-50">
          {loading ? 'Creating account...' : 'Sign Up'}
        </button>
        <p className="text-sm text-center text-stub/70">
          Already have an account? <Link to="/login" className="text-gold hover:underline">Log in</Link>
        </p>
      </form>
    </div>
  );
}
