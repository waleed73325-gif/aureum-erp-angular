/**
 * Generates the next sequential code without collisions even after deletions.
 */
export function nextSequenceCode(
  existingCodes: readonly (string | undefined)[],
  prefix: string,
  padLength = 3,
  startFrom = 1,
): string {
  let maxNum = 0;

  for (const code of existingCodes) {
    if (!code) continue;

    let numericPart: string | undefined;
    if (prefix && code.startsWith(prefix)) {
      const rest = code.slice(prefix.length);
      if (/^\d+$/.test(rest)) {
        numericPart = rest;
      }
    } else {
      const match = code.match(/(\d+)$/);
      numericPart = match?.[1];
    }

    if (numericPart) {
      const parsed = Number.parseInt(numericPart, 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  const next = Math.max(maxNum + 1, startFrom);
  return `${prefix}${String(next).padStart(padLength, '0')}`;
}

/**
 * Generates a unique voucher number either sequentially from loaded vouchers
 * or via a timestamp+random suffix when transactions are not loaded for the current role.
 */
export function generateVoucherNumber(
  existingVoucherNumbers: readonly (string | undefined)[],
  prefix = 'VCH-2026-',
): string {
  if (existingVoucherNumbers.length > 0) {
    return nextSequenceCode(existingVoucherNumbers, prefix, 3, 101);
  }
  const suffix = `${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
  return `${prefix}${suffix}`;
}

/**
 * Aggregates line item quantities by productId to prevent parallel PATCH race conditions
 * when the same product appears on multiple lines in an invoice or purchase order.
 */
export function aggregateItemQuantities<
  T extends { productId: string; quantity: number; unitCost?: number },
>(items: readonly T[]): Map<string, { quantity: number; unitCost?: number }> {
  const aggregated = new Map<string, { quantity: number; unitCost?: number }>();

  for (const item of items) {
    if (!item.productId) continue;
    const qty = Number(item.quantity || 0);
    const existing = aggregated.get(item.productId);
    const unitCost =
      item.unitCost !== undefined && Number(item.unitCost) > 0
        ? Number(item.unitCost)
        : existing?.unitCost;

    if (existing) {
      aggregated.set(item.productId, {
        quantity: existing.quantity + qty,
        ...(unitCost !== undefined ? { unitCost } : {}),
      });
    } else {
      aggregated.set(item.productId, {
        quantity: qty,
        ...(unitCost !== undefined ? { unitCost } : {}),
      });
    }
  }

  return aggregated;
}
