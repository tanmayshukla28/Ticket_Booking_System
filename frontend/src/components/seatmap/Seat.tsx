import { SeatMapSeat } from '../../hooks/useSeatMap';

interface Props {
  seat: SeatMapSeat;
  isSelected: boolean;
  onClick: (seat: SeatMapSeat) => void;
}

const STATUS_STYLES: Record<string, string> = {
  AVAILABLE: 'bg-white/10 hover:bg-gold/30 border-white/20 cursor-pointer',
  HELD: 'bg-seatHeld/40 border-seatHeld cursor-not-allowed opacity-70',
  BOOKED: 'bg-seatBooked/50 border-seatBooked cursor-not-allowed opacity-60',
};

export default function Seat({ seat, isSelected, onClick }: Props) {
  const disabled = seat.status !== 'AVAILABLE';
  const selectedStyle = isSelected ? 'ring-2 ring-gold bg-gold/40 border-gold' : '';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onClick(seat)}
      title={`${seat.row_label}${seat.seat_number} · ${seat.category_name} · ${seat.status}`}
      className={`w-8 h-8 md:w-9 md:h-9 rounded-t-md border text-[10px] font-semibold flex items-center justify-center transition-colors ${STATUS_STYLES[seat.status]} ${selectedStyle}`}
    >
      {seat.seat_number}
    </button>
  );
}
