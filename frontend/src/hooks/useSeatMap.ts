import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/axiosClient';
import { useSocket } from '../context/SocketContext';

export interface SeatMapSeat {
  show_seat_id: string;
  status: 'AVAILABLE' | 'HELD' | 'BOOKED';
  held_by: string | null;
  hold_expires_at: string | null;
  row_label: string;
  seat_number: number;
  category_id: string;
  category_name: string;
  color_code: string;
}

/**
 * Fetches the seat map once via REST, then patches individual seats in
 * place as `seat_status_changed` events arrive over the shared socket —
 * this is what makes the grid update live across every connected client
 * without a full re-fetch.
 */
export function useSeatMap(eventId: string | undefined) {
  const [seats, setSeats] = useState<SeatMapSeat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const socket = useSocket();

  const refetch = useCallback(async () => {
    if (!eventId) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/seatmap/${eventId}`);
      setSeats(data.data);
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load seat map');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  useEffect(() => {
    if (!socket || !eventId) return;
    socket.emit('join_event_room', eventId);

    const handler = (payload: { showSeatId: string; status: SeatMapSeat['status']; holdExpiresAt?: string }) => {
      setSeats((prev) =>
        prev.map((s) =>
          s.show_seat_id === payload.showSeatId
            ? { ...s, status: payload.status, hold_expires_at: payload.holdExpiresAt ?? null }
            : s
        )
      );
    };
    socket.on('seat_status_changed', handler);

    return () => {
      socket.emit('leave_event_room', eventId);
      socket.off('seat_status_changed', handler);
    };
  }, [socket, eventId]);

  return { seats, loading, error, refetch };
}
