import { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/axiosClient';

const ROW_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export default function CreateVenue() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [totalRows, setTotalRows] = useState(5);
  const [totalColumns, setTotalColumns] = useState(8);
  const [categoryNames, setCategoryNames] = useState('Premium, Standard');
  const [rowCategoryMap, setRowCategoryMap] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const categories = categoryNames.split(',').map((c) => c.trim()).filter(Boolean);
  const rowLabels = Array.from({ length: totalRows }, (_, i) => ROW_LETTERS[i] ?? `R${i}`);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.post('/venues', {
        name,
        address,
        totalRows,
        totalColumns,
        categories: categories.map((name) => ({ name })),
        rowCategoryMap,
      });
      navigate('/organiser/events/new');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create venue');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-10">
      <h1 className="font-display text-4xl text-gold mb-8 tracking-wide">Create Venue</h1>
      <form onSubmit={handleSubmit} className="space-y-4 bg-marquee/60 border border-white/10 rounded-2xl p-8">
        {error && <p className="text-seatBooked text-sm">{error}</p>}

        <div>
          <label className="text-xs uppercase tracking-wide text-stub/60">Venue Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required
            className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2" />
        </div>
        <div>
          <label className="text-xs uppercase tracking-wide text-stub/60">Address</label>
          <input value={address} onChange={(e) => setAddress(e.target.value)}
            className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs uppercase tracking-wide text-stub/60">Rows</label>
            <input type="number" min={1} max={26} value={totalRows} onChange={(e) => setTotalRows(parseInt(e.target.value) || 1)}
              className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2" />
          </div>
          <div>
            <label className="text-xs uppercase tracking-wide text-stub/60">Seats per Row</label>
            <input type="number" min={1} value={totalColumns} onChange={(e) => setTotalColumns(parseInt(e.target.value) || 1)}
              className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2" />
          </div>
        </div>
        <div>
          <label className="text-xs uppercase tracking-wide text-stub/60">Seat Categories (comma-separated)</label>
          <input value={categoryNames} onChange={(e) => setCategoryNames(e.target.value)}
            className="w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2" />
        </div>

        <div>
          <label className="text-xs uppercase tracking-wide text-stub/60 block mb-2">Assign each row to a category</label>
          <div className="grid grid-cols-4 gap-2">
            {rowLabels.map((row) => (
              <div key={row} className="flex items-center gap-2">
                <span className="w-5 text-sm">{row}</span>
                <select value={rowCategoryMap[row] || ''} onChange={(e) => setRowCategoryMap({ ...rowCategoryMap, [row]: e.target.value })}
                  required className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-sm">
                  <option value="">–</option>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            ))}
          </div>
        </div>

        <button disabled={loading} className="w-full bg-gold text-ink font-semibold py-2.5 rounded-lg disabled:opacity-50">
          {loading ? 'Creating...' : 'Create Venue'}
        </button>
      </form>
    </div>
  );
}
