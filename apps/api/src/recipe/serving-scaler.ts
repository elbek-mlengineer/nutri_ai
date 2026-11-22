export interface ScaledQuantity {
  amountNumeric: number | null;
  amountDisplay: string;
  unit: string | null;
}

/**
 * Cleanly scales ingredient quantity according to selected servings vs base servings.
 * Handles numeric values, decimals, and qualitative terms ("to taste", "pinch", etc.)
 */
export function scaleIngredientQuantity(
  amountNumeric: number | null | undefined,
  amountDisplay: string | null | undefined,
  unit: string | null | undefined,
  baseServings: number,
  selectedServings: number,
): ScaledQuantity {
  if (baseServings <= 0 || selectedServings <= 0) {
    return {
      amountNumeric: amountNumeric ?? null,
      amountDisplay: amountDisplay ?? '',
      unit: unit ?? null,
    };
  }

  const factor = selectedServings / baseServings;

  if (amountNumeric !== null && amountNumeric !== undefined && !isNaN(amountNumeric)) {
    const scaled = amountNumeric * factor;
    // Format to max 2 decimal places, removing trailing zeros
    const formatted = parseFloat(scaled.toFixed(2));
    return {
      amountNumeric: formatted,
      amountDisplay: formatted.toString(),
      unit: unit ?? null,
    };
  }

  // If there's an amountDisplay string like "400" or "1/2" or "to taste"
  if (amountDisplay) {
    const trimmed = amountDisplay.trim();

    // Check if it's a simple number string
    const parsed = parseFloat(trimmed);
    if (!isNaN(parsed) && parsed.toString() === trimmed) {
      const scaled = parsed * factor;
      const formatted = parseFloat(scaled.toFixed(2));
      return {
        amountNumeric: formatted,
        amountDisplay: formatted.toString(),
        unit: unit ?? null,
      };
    }

    // Check fraction like "1/2", "1/4", "3/4"
    const fractionMatch = trimmed.match(/^(\d+)\/(\d+)$/);
    if (fractionMatch) {
      const num = parseInt(fractionMatch[1], 10);
      const den = parseInt(fractionMatch[2], 10);
      if (den !== 0) {
        const val = (num / den) * factor;
        const formatted = parseFloat(val.toFixed(2));
        return {
          amountNumeric: formatted,
          amountDisplay: formatted.toString(),
          unit: unit ?? null,
        };
      }
    }

    // Qualitative strings ("to taste", "pinch", etc.) stay untouched
    return {
      amountNumeric: null,
      amountDisplay: trimmed,
      unit: unit ?? null,
    };
  }

  return {
    amountNumeric: null,
    amountDisplay: '',
    unit: unit ?? null,
  };
}
