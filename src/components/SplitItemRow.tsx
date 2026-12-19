import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { clsx } from 'clsx';
import type { Friend, Item } from '../types';
import { splitEvenly } from '../utils/calculations';

interface SplitItemRowProps {
  friends: Friend[];
  item: Item;
  colSpan: number;
  onApply: (splits: Record<string, number>) => void;
  onCancel: () => void;
}

export const SplitItemRow: React.FC<SplitItemRowProps> = ({ friends, item, colSpan, onApply, onCancel }) => {
  const [price, setPrice] = useState(() => {
    const current = friends.reduce((sum, f) => sum + (item.splits[f.id] || 0), 0);
    return current ? current.toFixed(2) : '';
  });
  // Two or more people already sharing: keep that group. Otherwise start with everyone.
  const [excluded, setExcluded] = useState<Set<string>>(() => {
    const sharing = friends.filter(f => item.splits[f.id]);
    if (sharing.length < 2) return new Set();
    return new Set(friends.filter(f => !item.splits[f.id]).map(f => f.id));
  });

  const selectedIds = friends.filter(f => !excluded.has(f.id)).map(f => f.id);
  const total = parseFloat(price) || 0;
  const canApply = total !== 0 && selectedIds.length > 0;

  const shares = canApply ? Object.values(splitEvenly(total, selectedIds)) : [];
  const low = Math.min(...shares);
  const high = Math.max(...shares);

  const toggle = (id: string) => {
    setExcluded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canApply) onApply(splitEvenly(total, selectedIds));
  };

  return (
    <tr className="border-b border-zinc-800/50 bg-zinc-900/40">
      <td colSpan={colSpan} className="py-2 pl-6 pr-3">
        {/* w-0 min-w-full: wrap inside the table's width instead of stretching it */}
        <form
          onSubmit={handleSubmit}
          onKeyDown={e => { if (e.key === 'Escape') onCancel(); }}
          className="flex flex-wrap items-center gap-2 w-0 min-w-full text-xs"
        >
          <input
            type="number"
            step="0.01"
            autoFocus
            aria-label="Item price"
            value={price}
            onChange={e => setPrice(e.target.value)}
            onFocus={e => e.currentTarget.select()}
            onWheel={e => e.currentTarget.blur()}
            placeholder="Price"
            className="w-24 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 outline-none text-right text-zinc-200 focus:border-zinc-600 placeholder:text-zinc-600"
          />
          {friends.map(f => {
            const isIn = !excluded.has(f.id);
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={isIn}
                onClick={() => toggle(f.id)}
                className={clsx(
                  'flex items-center gap-1 rounded px-2 py-1 border transition-colors',
                  isIn ? 'bg-zinc-800 border-zinc-700 text-zinc-100' : 'border-zinc-800 text-zinc-500 hover:text-zinc-300',
                )}
              >
                {isIn && <Check size={12} />}
                {f.name || 'Unnamed'}
              </button>
            );
          })}
          {canApply && (
            <span className="text-zinc-500 font-mono">
              {low === high ? low.toFixed(2) : `${low.toFixed(2)} – ${high.toFixed(2)}`} each
            </span>
          )}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="submit"
              disabled={!canApply}
              className="bg-zinc-100 hover:bg-white text-zinc-900 font-medium rounded px-3 py-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Split
            </button>
            <button type="button" onClick={onCancel} className="text-zinc-500 hover:text-zinc-300 px-1 py-1 transition-colors">
              Cancel
            </button>
          </div>
        </form>
      </td>
    </tr>
  );
};
