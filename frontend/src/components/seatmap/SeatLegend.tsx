export default function SeatLegend() {
  const items = [
    { label: 'Available', className: 'bg-white/10 border-white/20' },
    { label: 'Selected', className: 'bg-gold/40 border-gold' },
    { label: 'Held', className: 'bg-seatHeld/40 border-seatHeld' },
    { label: 'Booked', className: 'bg-seatBooked/50 border-seatBooked' },
  ];
  return (
    <div className="flex flex-wrap gap-4 text-xs text-stub/70">
      {items.map((i) => (
        <div key={i.label} className="flex items-center gap-2">
          <span className={`w-4 h-4 rounded border ${i.className}`} />
          {i.label}
        </div>
      ))}
    </div>
  );
}
