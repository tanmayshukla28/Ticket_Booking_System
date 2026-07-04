import { useMemo } from 'react';
import { SeatMapSeat } from '../../hooks/useSeatMap';
import Seat from './Seat';
import SeatLegend from './SeatLegend';

interface Props {
  seats: SeatMapSeat[];
  selectedIds: Set<string>;
  onToggleSeat: (seat: SeatMapSeat) => void;
}

export default function SeatGrid({ seats, selectedIds, onToggleSeat }: Props) {
  const rows = useMemo(() => {
    const grouped = new Map<string, SeatMapSeat[]>();
    for (const seat of seats) {
      if (!grouped.has(seat.row_label)) grouped.set(seat.row_label, []);
      grouped.get(seat.row_label)!.push(seat);
    }
    return Array.from(grouped.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [seats]);

  return (
    <div className="space-y-6">
      <div className="bg-marquee/60 border border-white/10 rounded-2xl p-6 md:p-10 overflow-x-auto">
        <div className="mx-auto mb-8 h-2 w-3/4 rounded-full bg-gradient-to-r from-transparent via-gold/60 to-transparent" />
        <p className="text-center text-xs uppercase tracking-[0.3em] text-stub/50 mb-8">Screen this way</p>
        <div className="flex flex-col items-center gap-2 min-w-max mx-auto">
          {rows.map(([rowLabel, rowSeats]) => (
            <div key={rowLabel} className="flex items-center gap-2">
              <span className="w-5 text-xs text-stub/50 font-semibold">{rowLabel}</span>
              <div className="flex gap-1.5">
                {rowSeats
                  .sort((a, b) => a.seat_number - b.seat_number)
                  .map((seat) => (
                    <Seat
                      key={seat.show_seat_id}
                      seat={seat}
                      isSelected={selectedIds.has(seat.show_seat_id)}
                      onClick={onToggleSeat}
                    />
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <SeatLegend />
    </div>
  );
}
