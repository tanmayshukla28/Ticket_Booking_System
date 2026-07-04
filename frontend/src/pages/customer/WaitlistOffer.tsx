import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api/axiosClient';

/**
 * Landing page for the time-limited waitlist offer link sent by email.
 * Shows the offer's remaining time and lets the customer complete
 * checkout for the specific seat that was reserved for them.
 */
export default function WaitlistOffer() {
  const { token } = useParams<{ token: string }>();
  const [offer, setOffer] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<any>(null);

  useEffect(() => {
    if (!token) return;
    api.get(`/waitlist/offer/${token}`)
      .then((res) => setOffer(res.data.data))
      .catch((err) => setError(err.response?.data?.message || 'Offer not found or expired'));
  }, [token]);

  async function handleClaim() {
    if (!offer) return;
    try {
      const { data } = await api.post('/bookings', {
        eventId: offer.event_id,
        showSeatIds: [offer.offered_show_seat_id],
      });
      setBooking(data.data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Could not complete booking — the offer may have expired');
    }
  }

  if (booking) {
    return (
      <div className="max-w-lg mx-auto px-6 py-16 text-center">
        <h1 className="font-display text-4xl text-gold mb-4">Seat Claimed! 🎉</h1>
        <p className="text-stub/70">Reference: <span className="font-mono">{booking.booking_reference}</span></p>
        {booking.qr_code_data_url && <img src={booking.qr_code_data_url} className="mx-auto w-48 h-48 mt-6 rounded-lg" />}
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-6 py-16 text-center">
      <h1 className="font-display text-3xl text-gold mb-4">Waitlist Offer</h1>
      {error && <p className="text-seatBooked">{error}</p>}
      {offer && !error && (
        <>
          <p className="text-stub/70 mb-2">A seat for <strong>{offer.event_title}</strong> is reserved for you.</p>
          <p className="text-sm text-stub/50 mb-6">Offer expires at: {new Date(offer.offer_expires_at).toLocaleString()}</p>
          <button onClick={handleClaim} className="bg-gold text-ink font-semibold px-8 py-3 rounded-full hover:opacity-90">
            Claim This Seat
          </button>
        </>
      )}
    </div>
  );
}
