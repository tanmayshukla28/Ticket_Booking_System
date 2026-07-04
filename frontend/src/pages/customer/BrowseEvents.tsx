import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/axiosClient';
import { Calendar, MapPin } from 'lucide-react';

interface EventItem {
  id: string;
  title: string;
  category: string;
  event_date: string;
  start_time: string;
  venue_name: string;
  venue_address: string;
}

export default function BrowseEvents() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.get('/events', { params: categoryFilter ? { category: categoryFilter } : {} })
      .then((res) => setEvents(res.data.data))
      .finally(() => setLoading(false));
  }, [categoryFilter]);

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex items-center justify-between mb-8">
        <h1 className="font-display text-4xl text-gold tracking-wide">Now Showing</h1>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}
          className="bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-sm">
          <option value="">All Categories</option>
          <option value="MOVIE">Movies</option>
          <option value="CONCERT">Concerts</option>
          <option value="OTHER">Other</option>
        </select>
      </div>

      {loading && <p className="text-stub/60">Loading events...</p>}
      {!loading && events.length === 0 && <p className="text-stub/60">No events found.</p>}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {events.map((ev) => (
          <Link key={ev.id} to={`/events/${ev.id}`}
            className="bg-marquee/60 border border-white/10 rounded-2xl p-6 hover:border-gold/60 transition-colors group">
            <span className="text-[10px] uppercase tracking-widest text-gold/80">{ev.category}</span>
            <h2 className="font-display text-2xl mt-1 group-hover:text-gold transition-colors">{ev.title}</h2>
            <div className="mt-4 space-y-1 text-sm text-stub/60">
              <div className="flex items-center gap-2"><Calendar size={14} /> {ev.event_date} · {ev.start_time}</div>
              <div className="flex items-center gap-2"><MapPin size={14} /> {ev.venue_name}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
