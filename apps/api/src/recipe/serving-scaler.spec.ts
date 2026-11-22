import { describe, it, expect } from 'vitest';
import { scaleIngredientQuantity } from './serving-scaler.js';

describe('Serving Scaler', () => {
  it('scales numeric quantity proportionally', () => {
    // 400g at 4 servings scaled to 2 servings -> 200g
    const result = scaleIngredientQuantity(400, '400', 'g', 4, 2);
    expect(result.amountNumeric).toBe(200);
    expect(result.amountDisplay).toBe('200');
    expect(result.unit).toBe('g');
  });

  it('scales up when servings increase', () => {
    // 2 eggs at 2 servings scaled to 6 servings -> 6 eggs
    const result = scaleIngredientQuantity(2, '2', 'pcs', 2, 6);
    expect(result.amountNumeric).toBe(6);
    expect(result.amountDisplay).toBe('6');
  });

  it('handles fractional amounts like 1/2', () => {
    // 1/2 tsp at 4 servings scaled to 2 servings -> 0.25 tsp
    const result = scaleIngredientQuantity(null, '1/2', 'tsp', 4, 2);
    expect(result.amountNumeric).toBe(0.25);
    expect(result.amountDisplay).toBe('0.25');
  });

  it('leaves qualitative strings intact (e.g. to taste)', () => {
    const result = scaleIngredientQuantity(null, 'ta\'bga ko\'ra (to taste)', null, 4, 2);
    expect(result.amountNumeric).toBeNull();
    expect(result.amountDisplay).toBe('ta\'bga ko\'ra (to taste)');
  });
});
