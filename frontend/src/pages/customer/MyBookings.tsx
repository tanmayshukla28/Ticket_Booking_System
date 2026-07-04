import { useEffect, useState } from 'react';
import { api } from '../../api/axiosClient';

export default function MyBookings() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    api.get('/bookings/my').then((res) => setBookings(res.data.data)).finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function handleCancel(bookingId: string) {
    if (!confirm('Cancel this booking? Seats will be released and may go to the waitlist.')) return;
    try {
      await api.post(`/bookings/${bookingId}/cancel`);
      load();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Cancellation failed');
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <h1 className="font-display text-4xl text-gold mb-8 tracking-wide">My Bookings</h1>
      {loading && <p className="text-stub/60">Loading...</p>}
      {!loading && bookings.length === 0 && <p className="text-stub/60">You have no bookings yet.</p>}

      <div className="space-y-4">
        {bookings.map((b) => (
          <div key={b.id} className="bg-marquee/60 border border-white/10 rounded-2xl p-6 flex justify-between items-center">
            <div>
              <h2 className="font-display text-xl">{b.event_title}</h2>
              <p className="text-sm text-stub/60">{b.venue_name} · {b.event_date} · {b.start_time}</p>
              <p className="text-xs text-stub/50 mt-1 font-mono">{b.booking_reference}</p>
              <span className={`inline-block mt-2 text-xs px-2 py-0.5 rounded-full ${b.status === 'CONFIRMED' ? 'bg-seatAvail/30 text-seatAvail' : 'bg-seatBooked/30 text-seatBooked'}`}>
                {b.status}
              </span>
            </div>
            <div className="flex flex-col items-end gap-2">
              {b.qr_code_data_url && <img src={b.qr_code_data_url} alt="QR" className="w-16 h-16 rounded" />}
              {b.status === 'CONFIRMED' && (
                <button onClick={() => handleCancel(b.id)} className="text-xs text-seatBooked hover:underline">
                  Cancel Booking
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
