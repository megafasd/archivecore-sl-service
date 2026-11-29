import { reciprocalRankFusion, RRF_K } from './rrf.util';

describe('reciprocalRankFusion', () => {
  it('scores each id as the sum of 1/(k+rank) over the lists it appears in', () => {
    const [a, b, c] = reciprocalRankFusion([
      ['a', 'b'],
      ['b', 'c'],
    ]).sort((x, y) => x.id.localeCompare(y.id));

    expect(a.score).toBeCloseTo(1 / (RRF_K + 1));
    expect(b.score).toBeCloseTo(1 / (RRF_K + 2) + 1 / (RRF_K + 1));
    expect(c.score).toBeCloseTo(1 / (RRF_K + 2));
    expect(b.ranks).toEqual([2, 1]);
    expect(c.ranks).toEqual([0, 2]);
  });

  it('ranks an id found by both searches above ids found by one', () => {
    const fused = reciprocalRankFusion([
      ['vec-only', 'both'],
      ['text-only', 'both'],
    ]);
    expect(fused[0].id).toBe('both');
  });

  it('handles empty lists', () => {
    expect(reciprocalRankFusion([[], []])).toEqual([]);
    expect(reciprocalRankFusion([['x'], []])).toEqual([
      { id: 'x', score: 1 / (RRF_K + 1), ranks: [1, 0] },
    ]);
  });

  it('ignores duplicate ids within one list', () => {
    const [only] = reciprocalRankFusion([['x', 'x']]);
    expect(only.score).toBeCloseTo(1 / (RRF_K + 1));
    expect(only.ranks).toEqual([1]);
  });
});
