import { useEffect, useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/axiosClient';

export default function CreateEvent() {
  const navigate = useNavigate();
  const [venues, setVenues] = useState<any[]>([]);
  const [venueId, setVenueId] = useState('');
  const [categories, setCategories] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('MOVIE');
  const [eventDate, setEventDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/venues').then((res) => setVenues(res.data.data));
  }, []);

  useEffect(() => {
    if (!venueId) { setCategories([]); return; }
    api.get(`/venues/${venueId}`).then((res) => setCategories(res.data.data.categories));
  }, [venueId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const pricing = categories.map((c) => ({ categoryId: c.id, price: parseFloat(prices[c.id] || '0') }));
      await api.post('/events', { venueId, title, description, category, eventDate, startTime, pricing });
      navigate('/organiser/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create event');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-10">
      <h1 className="font-display text-4xl text-gold mb-8 tracking-wide">Create Event</h1>
      <form onSubmit={handleSubmit} className="space-y-4 bg-marquee/60 border border-white/10 rounded-2xl p-8">
        {error && <p className="text-seatBooked text-sm">{error}</p>}

        <div>
          <label className="text-xs uppercase tracking-wide text-stub/60">Venue</label>
          <select value={venueId} onChange={(e) => setVenueId(e.target.value)} required
            className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2">
            <option value="">Select a venue</option>
            {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </div>

        <div>
          <label className="text-xs uppercase tracking-wide text-stub/60">Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required
            className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2" />
        </div>

        <div>
          <label className="text-xs uppercase tracking-wide text-stub/60">Description</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)}
            className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2" />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="text-xs uppercase tracking-wide text-stub/60">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)}
              className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2">
              <option value="MOVIE">Movie</option>
              <option value="CONCERT">Concert</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label className="text-xs uppercase tracking-wide text-stub/60">Date</label>
            <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} required
              className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2" />
          </div>
          <div>
            <label className="text-xs uppercase tracking-wide text-stub/60">Time</label>
            <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required
              className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2" />
          </div>
        </div>

        {categories.length > 0 && (
          <div>
            <label className="text-xs uppercase tracking-wide text-stub/60 block mb-2">Pricing per Category</label>
            {categories.map((c) => (
              <div key={c.id} className="flex items-center gap-3 mb-2">
                <span className="w-24 text-sm">{c.name}</span>
                <input type="number" min="0" step="0.01" placeholder="Price"
                  value={prices[c.id] || ''}
                  onChange={(e) => setPrices({ ...prices, [c.id]: e.target.value })}
                  required
                  className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2" />
              </div>
            ))}
          </div>
        )}

        <button disabled={loading} className="w-full bg-gold text-ink font-semibold py-2.5 rounded-lg disabled:opacity-50">
          {loading ? 'Creating...' : 'Create Event'}
        </button>
      </form>
    </div>
  );
}
