import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import { BreakdownTable } from './BreakdownTable';
import type { Project } from '../types';

const initial: Project = {
  id: 'p1',
  name: 'Picnic',
  date: '2026-01-01T00:00:00.000Z',
  friends: [{ id: 'a', name: 'Alice' }, { id: 'b', name: 'Bob' }, { id: 'c', name: 'Cara' }],
  receipts: [{
    id: 'r1', name: 'Bakery', expectedTotal: 0, taxPercentage: 0,
    items: [{ id: 'i1', name: 'Cake', splits: { a: 5 } }],
  }],
};

const setup = () => {
  let latest = initial;
  const Harness = () => {
    const [project, setProject] = useState(initial);
    return <BreakdownTable project={project} updateProject={p => { latest = p; setProject(p); }} />;
  };
  render(<Harness />);
  fireEvent.click(screen.getByTitle('Split evenly'));
  return { splits: () => latest.receipts[0].items[0].splits };
};

const price = () => screen.getByLabelText('Item price');
const apply = () => screen.getByRole('button', { name: 'Split' });

describe('splitting an item', () => {
  it('starts with the current amount and everyone selected', () => {
    setup();
    expect(price()).toHaveValue(5);
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(3);
  });

  it('replaces the row with even shares, clearing anyone left out', () => {
    const { splits } = setup();
    fireEvent.change(price(), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Alice' }));
    fireEvent.click(apply());
    expect(splits()).toEqual({ b: 4.5, c: 4.5 });
    expect(screen.queryByLabelText('Item price')).not.toBeInTheDocument();
  });

  it('keeps the same group when opened again', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Cara' }));
    fireEvent.click(apply());
    fireEvent.click(screen.getByTitle('Split evenly'));
    expect(screen.getByRole('button', { name: 'Cara' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('changes nothing on cancel', () => {
    const { splits } = setup();
    fireEvent.change(price(), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(splits()).toEqual({ a: 5 });
    expect(screen.queryByLabelText('Item price')).not.toBeInTheDocument();
  });

  it('cannot apply without a price', () => {
    setup();
    fireEvent.change(price(), { target: { value: '' } });
    expect(apply()).toBeDisabled();
  });
});
