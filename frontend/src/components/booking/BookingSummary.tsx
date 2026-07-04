import { SeatMapSeat } from '../../hooks/useSeatMap';

interface Props {
  seats: SeatMapSeat[];
  pricing: { category_id: string; price: string; category_name: string }[];
}

export default function BookingSummary({ seats, pricing }: Props) {
  const priceFor = (categoryId: string) => parseFloat(pricing.find((p) => p.category_id === categoryId)?.price || '0');
  const total = seats.reduce((sum, s) => sum + priceFor(s.category_id), 0);

  return (
    <div className="bg-marquee/60 border border-white/10 rounded-2xl p-6 space-y-3">
      <h3 className="font-display text-2xl tracking-wide text-gold">Your Selection</h3>
      {seats.length === 0 && <p className="text-stub/50 text-sm">No seats selected yet.</p>}
      <ul className="space-y-1 text-sm">
        {seats.map((s) => (
          <li key={s.show_seat_id} className="flex justify-between">
            <span>{s.row_label}{s.seat_number} · {s.category_name}</span>
            <span>₹{priceFor(s.category_id).toFixed(2)}</span>
          </li>
        ))}
      </ul>
      <div className="border-t border-white/10 pt-3 flex justify-between font-semibold">
        <span>Total</span>
        <span>₹{total.toFixed(2)}</span>
      </div>
    </div>
  );
}
