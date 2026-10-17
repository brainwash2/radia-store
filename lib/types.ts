export type Category = 'women' | 'men' | 'kids' | 'accessories';

export type Locale = 'fr' | 'ar';

export interface LocalizedString {
  fr: string;
  ar: string;
}

export interface ProductColor {
  name: LocalizedString;
  hex: string;
}

export interface ProductVariant {
  size: string;
  stock: number;
}

export interface Product {
  id: string;
  slug: string;
  name: LocalizedString;
  description: LocalizedString;
  price: number;
  salePrice?: number;
  category: Category;
  sizes: string[];
  colors: ProductColor[];
  variants: ProductVariant[];
  images: string[];
  isNew: boolean;
  isBestSeller: boolean;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  price: number;
  image: string;
  size: string;
  color: string;
  quantity: number;
}

export interface Wilaya {
  code: number;
  name: string;
  arName: string;
}

export interface ShippingFee {
  wilayaCode: number;
  homeDelivery: number;
  stopDesk: number;
}

export type DeliveryType = 'home' | 'desk';

export type OrderStatus = 'new' | 'confirmed' | 'shipped' | 'delivered' | 'returned';

export interface Order {
  id: string;
  customerName: string;
  phone: string;
  wilaya: string;
  commune: string;
  address: string;
  deliveryType: DeliveryType;
  note?: string;
  items: CartItem[];
  subtotal: number;
  shipping: number;
  total: number;
  status: OrderStatus;
  date: string;
}

export const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '34', '36', '38', '40', '42', '44', 'One Size'];

export const ALL_COLORS: ProductColor[] = [
  { name: { fr: 'Noir', ar: 'أسود' }, hex: '#1a1a1a' },
  { name: { fr: 'Blanc', ar: 'أبيض' }, hex: '#ffffff' },
  { name: { fr: 'Beige', ar: 'بيج' }, hex: '#e8dccc' },
  { name: { fr: 'Terracotta', ar: 'طيني' }, hex: '#c2553a' },
  { name: { fr: 'Olive', ar: 'زيتي' }, hex: '#6b7c5a' },
  { name: { fr: 'Bleu marine', ar: 'كحلي' }, hex: '#1e3a5f' },
  { name: { fr: 'Bordeaux', ar: 'خمري' }, hex: '#722f37' },
  { name: { fr: 'Camel', ar: 'جمل' }, hex: '#c19a6b' },
  { name: { fr: 'Gris', ar: 'رمادي' }, hex: '#8a8178' },
  { name: { fr: 'Rose poudré', ar: 'وردي' }, hex: '#e8c4c0' },
];
