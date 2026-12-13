import { useState, type FormEvent } from 'react';

export function AddSeatsForm({
  eventName,
  onAddSeats,
}: {
  eventName: string;
  onAddSeats: (seats: number) => Promise<void>;
}) {
  const [seats, setSeats] = useState('10');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = Number(seats);
    if (seats.trim() === '' || !Number.isInteger(parsed) || parsed < 1) {
      setError('Enter a whole number >= 1');
      return;
    }

    setSubmitting(true);
    try {
      await onAddSeats(parsed);
      setSeats('10');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add seats');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <input
          type="number"
          min="1"
          step="1"
          aria-label={`Add seats for ${eventName}`}
          value={seats}
          onChange={(e) => setSeats(e.target.value)}
          className="w-20 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
        >
          {submitting ? 'Adding...' : 'Add seats'}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-rose-600">
          {error}
        </p>
      )}
    </form>
  );
}
