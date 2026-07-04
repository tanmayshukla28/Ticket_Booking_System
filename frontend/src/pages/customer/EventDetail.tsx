import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../../api/axiosClient';
import { useSeatMap, SeatMapSeat } from '../../hooks/useSeatMap';
import SeatGrid from '../../components/seatmap/SeatGrid';
import BookingSummary from '../../components/booking/BookingSummary';
import CheckoutTimer from '../../components/booking/CheckoutTimer';
import { useAuth } from '../../context/AuthContext';

export default function EventDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { seats, loading, error, refetch } = useSeatMap(id);
  const [eventInfo, setEventInfo] = useState<any>(null);
  const [pricing, setPricing] = useState<any[]>([]);
  const [selected, setSelected] = useState<Map<string, SeatMapSeat>>(new Map());
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<any>(null);

  useEffect(() => {
    if (!id) return;
    api.get(`/events/${id}`).then((res) => {
      setEventInfo(res.data.data.event);
      setPricing(res.data.data.pricing);
    });
  }, [id]);

  const soldOutCategories = useCallback(() => {
    const byCategory = new Map<string, { total: number; available: number; name: string }>();
    for (const s of seats) {
      const c = byCategory.get(s.category_id) || { total: 0, available: 0, name: s.category_name };
      c.total++;
      if (s.status === 'AVAILABLE') c.available++;
      byCategory.set(s.category_id, c);
    }
    return Array.from(byCategory.entries()).filter(([, v]) => v.available === 0);
  }, [seats]);

  async function toggleSeat(seat: SeatMapSeat) {
    setActionError(null);
    const next = new Map(selected);
    if (next.has(seat.show_seat_id)) {
      // Deselecting: release the hold immediately
      next.delete(seat.show_seat_id);
      setSelected(next);
      try {
        await api.post('/seatmap/release', { eventId: id, showSeatId: seat.show_seat_id });
      } catch { /* best-effort */ }
      return;
    }

    if (!user) {
      navigate('/login');
      return;
    }

    try {
      const { data } = await api.post('/seatmap/hold', { eventId: id, showSeatIds: [seat.show_seat_id] });
      if (data.held.length > 0) {
        next.set(seat.show_seat_id, seat);
        setSelected(next);
        setHoldExpiresAt(data.held[0].seat.hold_expires_at);
      } else {
        setActionError(data.failed[0]?.reason || 'Could not hold seat');
        refetch();
      }
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Could not hold seat — it may have just been taken');
      refetch();
    }
  }

  async function handleConfirmBooking() {
    if (!id || selected.size === 0) return;
    setConfirming(true);
    setActionError(null);
    try {
      const { data } = await api.post('/bookings', { eventId: id, showSeatIds: Array.from(selected.keys()) });
      setConfirmedBooking(data.data);
      setSelected(new Map());
      setHoldExpiresAt(null);
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Booking failed — your hold may have expired');
      refetch();
    } finally {
      setConfirming(false);
    }
  }

  async function handleJoinWaitlist(categoryId: string) {
    try {
      await api.post('/waitlist', { eventId: id, categoryId });
      alert('You have joined the waitlist for this category. We will email you if a seat opens up.');
    } catch (err: any) {
      alert(err.response?.data?.message || 'Could not join waitlist');
    }
  }

  if (confirmedBooking) {
    return (
      <div className="max-w-lg mx-auto px-6 py-16 text-center">
        <h1 className="font-display text-4xl text-gold mb-4">Booking Confirmed! 🎟️</h1>
        <p className="text-stub/70 mb-6">Reference: <span className="font-mono">{confirmedBooking.booking_reference}</span></p>
        {confirmedBooking.qr_code_data_url && (
          <img src={confirmedBooking.qr_code_data_url} alt="QR ticket" className="mx-auto w-48 h-48 rounded-lg" />
        )}
        <p className="mt-4 text-sm text-stub/60">A confirmation email with your QR ticket has been sent.</p>
        <button onClick={() => navigate('/my-bookings')} className="mt-6 bg-gold text-ink px-6 py-2.5 rounded-full font-semibold">
          View My Bookings
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      {eventInfo && (
        <div className="mb-8">
          <span className="text-[10px] uppercase tracking-widest text-gold/80">{eventInfo.category}</span>
          <h1 className="font-display text-4xl tracking-wide">{eventInfo.title}</h1>
          <p className="text-stub/60 mt-1">{eventInfo.venue_name} · {eventInfo.event_date} · {eventInfo.start_time}</p>
        </div>
      )}

      {loading && <p>Loading seat map...</p>}
      {error && <p className="text-seatBooked">{error}</p>}
      {actionError && <p className="text-seatBooked mb-4">{actionError}</p>}

      {holdExpiresAt && (
        <div className="mb-6">
          <CheckoutTimer expiresAt={holdExpiresAt} onExpire={() => { setSelected(new Map()); setHoldExpiresAt(null); refetch(); }} />
        </div>
      )}

      {!loading && seats.length > 0 && (
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <SeatGrid seats={seats} selectedIds={new Set(selected.keys())} onToggleSeat={toggleSeat} />
          </div>
          <div className="space-y-4">
            <BookingSummary seats={Array.from(selected.values())} pricing={pricing} />
            <button
              disabled={selected.size === 0 || confirming}
              onClick={handleConfirmBooking}
              className="w-full bg-gold text-ink font-semibold py-3 rounded-lg disabled:opacity-40 hover:opacity-90"
            >
              {confirming ? 'Confirming...' : `Confirm Booking (${selected.size} seat${selected.size !== 1 ? 's' : ''})`}
            </button>

            {soldOutCategories().length > 0 && (
              <div className="bg-marquee/60 border border-white/10 rounded-2xl p-4 space-y-2">
                <p className="text-sm text-stub/70">Sold out categories — join the waitlist:</p>
                {soldOutCategories().map(([catId, v]) => (
                  <button key={catId} onClick={() => handleJoinWaitlist(catId)}
                    className="w-full text-sm border border-gold/50 text-gold rounded-lg py-2 hover:bg-gold/10">
                    Join Waitlist — {v.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
