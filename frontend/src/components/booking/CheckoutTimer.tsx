import { useSeatHoldTimer } from '../../hooks/useSeatHoldTimer';

export default function CheckoutTimer({ expiresAt, onExpire }: { expiresAt: string | null; onExpire?: () => void }) {
  const secondsLeft = useSeatHoldTimer(expiresAt);

  if (secondsLeft === null) return null;
  if (secondsLeft <= 0) {
    onExpire?.();
    return <p className="text-seatBooked font-semibold">Your hold has expired. Please reselect seats.</p>;
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const urgent = secondsLeft < 60;

  return (
    <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border ${urgent ? 'border-seatBooked text-seatBooked animate-pulse' : 'border-gold text-gold'}`}>
      <span className="text-xs uppercase tracking-wide">Seats held for</span>
      <span className="font-display text-xl">{mins}:{secs.toString().padStart(2, '0')}</span>
    </div>
  );
}
