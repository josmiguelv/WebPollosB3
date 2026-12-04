/** Apply Pollos B3's minimum billable distance only to new web quotations.
 * Keep the Integrador's fee for fixed pricing, pickup and distances >= 1 km.
 * Never infer a rate from the fee, or use missing distance as zero. */
export function minimumWebDeliveryFee(
 fee: number, mode: string, distance: unknown, pricing: unknown, rate: unknown,
): number {
 if (mode !== 'delivery' || pricing !== 'PER_KM') return fee;
 if (typeof distance !== 'number' || !Number.isFinite(distance) || distance < 0)
  throw Error('No se recibió una distancia de delivery válida.');
 if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0)
  throw Error('No se recibió la tarifa por kilómetro publicada.');
 if (distance >= 1) return fee;
 return Math.max(fee, Math.round((rate + Number.EPSILON) * 100) / 100);
}
