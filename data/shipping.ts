import type { ShippingFee } from '../lib/types';

const southExtra = 600;
const highPlateauExtra = 300;

function generateShipping(): ShippingFee[] {
  const fees: ShippingFee[] = [];

  // South wilayas (higher fees)
  const south = [1, 8, 11, 30, 32, 33, 37, 45, 50, 52, 53, 54, 55, 56, 57, 58];
  // High plateau wilayas (medium fees)
  const highPlateau = [3, 5, 7, 12, 14, 17, 19, 20, 22, 28, 29, 34, 38, 40, 41, 44, 46, 49, 51];

  for (let code = 1; code <= 58; code++) {
    let base = 400;
    if (south.includes(code)) {
      base += southExtra;
    } else if (highPlateau.includes(code)) {
      base += highPlateauExtra;
    }
    fees.push({
      wilayaCode: code,
      homeDelivery: base,
      stopDesk: Math.max(base - 200, 200),
    });
  }

  return fees;
}

export const shippingFees: ShippingFee[] = generateShipping();

export function getShippingFee(wilayaCode: number, deliveryType: 'home' | 'desk'): number {
  const fee = shippingFees.find((f) => f.wilayaCode === wilayaCode);
  if (!fee) return 500;
  return deliveryType === 'home' ? fee.homeDelivery : fee.stopDesk;
}
