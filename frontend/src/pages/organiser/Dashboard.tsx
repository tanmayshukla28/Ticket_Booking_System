import { useEffect, useState } from 'react';
import { api } from '../../api/axiosClient';

export default function Dashboard() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/dashboard').then((res) => setRows(res.data.data)).finally(() => setLoading(false));
  }, []);

  const totalRevenue = rows.reduce((sum, r) => sum + parseFloat(r.total_revenue || 0), 0);

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <h1 className="font-display text-4xl text-gold mb-2 tracking-wide">Organiser Dashboard</h1>
      <p className="text-stub/60 mb-8">Total revenue across all events: <span className="text-gold font-semibold">₹{totalRevenue.toFixed(2)}</span></p>

      {loading && <p>Loading...</p>}

      <div className="grid md:grid-cols-2 gap-6">
        {rows.map((r) => (
          <div key={r.id} className="bg-marquee/60 border border-white/10 rounded-2xl p-6">
            <h2 className="font-display text-xl">{r.title}</h2>
            <p className="text-sm text-stub/60 mb-4">{r.venue_name} · {r.event_date} · {r.start_time}</p>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-stub/50">Confirmed Bookings</span><p className="font-semibold text-lg">{r.confirmed_bookings}</p></div>
              <div><span className="text-stub/50">Cancelled</span><p className="font-semibold text-lg">{r.cancelled_bookings}</p></div>
              <div><span className="text-stub/50">Seats Booked</span><p className="font-semibold text-lg">{r.seats_booked}/{r.total_seats}</p></div>
              <div><span className="text-stub/50">Revenue</span><p className="font-semibold text-lg text-gold">₹{parseFloat(r.total_revenue).toFixed(2)}</p></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
