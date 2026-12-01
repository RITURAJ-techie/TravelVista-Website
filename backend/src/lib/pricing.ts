/** GST applied to every booking, in percent. Calculated on the server only. */
export const TAX_PERCENT = 5;

export interface PriceBreakdown {
  unitPricePaise: number;
  quantity: number;
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
}

/** All amounts are integer paise. Rounds tax to the nearest paisa. */
export function computePrice(unitPricePaise: number, quantity: number): PriceBreakdown {
  const subtotalPaise = unitPricePaise * quantity;
  const taxPaise = Math.round((subtotalPaise * TAX_PERCENT) / 100);
  return { unitPricePaise, quantity, subtotalPaise, taxPaise, totalPaise: subtotalPaise + taxPaise };
}
