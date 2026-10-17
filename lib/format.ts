export function formatPrice(amount: number, currency = 'DA'): string {
  const formatted = amount.toLocaleString('fr-FR').replace(/\u202f/g, ' ');
  return `${formatted} ${currency}`;
}

export function generateOrderId(): string {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `RS-${timestamp}${random}`;
}

export function generateWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = phone.replace(/[^0-9]/g, '');
  const prefixedPhone = cleanPhone.startsWith('213')
    ? cleanPhone
    : cleanPhone.startsWith('0')
    ? '213' + cleanPhone.slice(1)
    : '213' + cleanPhone;
  return `https://wa.me/${prefixedPhone}?text=${encodeURIComponent(message)}`;
}

export function getCategorySlug(category: string): string {
  const map: Record<string, string> = {
    women: 'femme',
    men: 'homme',
    kids: 'enfant',
    accessories: 'accessoires',
  };
  return map[category] || category;
}

export function isValidAlgerianPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s-]/g, '').replace(/^\+213/, '0');
  return /^(05|06|07)\d{8}$/.test(cleaned);
}
