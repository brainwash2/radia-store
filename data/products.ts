import type { Product } from '../lib/types';

export const products: Product[] = [
  {
    id: 'w1',
    slug: 'robe-florale-cream',
    name: { fr: 'Robe florale crème', ar: 'فستان مزهر كريمي' },
    description: {
      fr: "Robe légère et élégante en tissu fluide, parfaite pour les occasions spéciales. Motif floral délicat sur fond crème.",
      ar: 'فستان خفيف وأنيق من قماش انسيابي، مثالي للمناسبات الخاصة. نقش زهري رائع على خلفية كريمية.',
    },
    price: 4800,
    salePrice: 3800,
    category: 'women',
    sizes: ['S', 'M', 'L', 'XL'],
    colors: [
      { name: { fr: 'Beige', ar: 'بيج' }, hex: '#e8dccc' },
      { name: { fr: 'Noir', ar: 'أسود' }, hex: '#1a1a1a' },
    ],
    variants: [
      { size: 'S', stock: 5 },
      { size: 'M', stock: 8 },
      { size: 'L', stock: 3 },
      { size: 'XL', stock: 2 },
    ],
    images: [
      'https://images.pexels.com/photos/30471956/pexels-photo-30471956.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/8070398/pexels-photo-8070398.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/8762424/pexels-photo-8762424.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: true,
    isBestSeller: false,
  },
  {
    id: 'w2',
    slug: 'veste-beige-oversize',
    name: { fr: 'Veste beige oversize', ar: 'سترة بيج واسعة' },
    description: {
      fr: "Veste oversize en tissu doux, coupe moderne et confortable. Idéale pour les saisons intermédiaires.",
      ar: 'سترة واسعة من قماش ناعم، قصة عصرية ومريحة. مثالية لمواسم الانتقال.',
    },
    price: 5200,
    category: 'women',
    sizes: ['S', 'M', 'L', 'XL'],
    colors: [
      { name: { fr: 'Beige', ar: 'بيج' }, hex: '#e8dccc' },
      { name: { fr: 'Camel', ar: 'جمل' }, hex: '#c19a6b' },
    ],
    variants: [
      { size: 'S', stock: 6 },
      { size: 'M', stock: 4 },
      { size: 'L', stock: 5 },
      { size: 'XL', stock: 0 },
    ],
    images: [
      'https://images.pexels.com/photos/27383816/pexels-photo-27383816.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/17474229/pexels-photo-17474229.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/7206226/pexels-photo-7206226.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: false,
    isBestSeller: true,
  },
  {
    id: 'w3',
    slug: 'ensemble-noir-elegant',
    name: { fr: 'Ensemble noir élégant', ar: 'طقم أسود أنيق' },
    description: {
      fr: "Ensemble deux pièces noir, parfait pour une soirée chic. Top et jupe assortis en tissu de qualité.",
      ar: 'طقطم من قطعتين أسود، مثالي لسهرة أنيقة. بلوزة وتنورة متناسقتين من قماش عالي الجودة.',
    },
    price: 6500,
    category: 'women',
    sizes: ['XS', 'S', 'M', 'L'],
    colors: [
      { name: { fr: 'Noir', ar: 'أسود' }, hex: '#1a1a1a' },
    ],
    variants: [
      { size: 'XS', stock: 3 },
      { size: 'S', stock: 5 },
      { size: 'M', stock: 7 },
      { size: 'L', stock: 2 },
    ],
    images: [
      'https://images.pexels.com/photos/31674938/pexels-photo-31674938.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/19927157/pexels-photo-19927157.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/39873722/pexels-photo-39873722.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: true,
    isBestSeller: true,
  },
  {
    id: 'w4',
    slug: 'tailleur-plaid-chic',
    name: { fr: 'Tailleur plaid chic', ar: 'بدلة كاروه أنيقة' },
    description: {
      fr: "Tailleur en motif plaid, coupe ajustée et style affirmé. Pour une allure professionnelle et tendance.",
      ar: 'بدلة بنقش كاروه، قصة مضبوطة وستايل جريء. لإطلالة مهنية وعصرية.',
    },
    price: 7200,
    salePrice: 5800,
    category: 'women',
    sizes: ['S', 'M', 'L'],
    colors: [
      { name: { fr: 'Gris', ar: 'رمادي' }, hex: '#8a8178' },
      { name: { fr: 'Noir', ar: 'أسود' }, hex: '#1a1a1a' },
    ],
    variants: [
      { size: 'S', stock: 4 },
      { size: 'M', stock: 3 },
      { size: 'L', stock: 6 },
    ],
    images: [
      'https://images.pexels.com/photos/17459712/pexels-photo-17459712.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/10873004/pexels-photo-10873004.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/10205888/pexels-photo-10205888.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: false,
    isBestSeller: false,
  },
  {
    id: 'm1',
    slug: 'turtleneck-noir-classique',
    name: { fr: 'Col roulé noir classique', ar: 'ياقة سوداء كلاسيكية' },
    description: {
      fr: "Col roulé en maille fine, basique intemporel pour toute garde-robe masculine. Confort et élégance.",
      ar: 'ياقة مطوية من حياكة رفيعة، قطعة أساسية خالدة لكل خزانة رجل. راحة وأناقة.',
    },
    price: 3200,
    category: 'men',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colors: [
      { name: { fr: 'Noir', ar: 'أسود' }, hex: '#1a1a1a' },
      { name: { fr: 'Bleu marine', ar: 'كحلي' }, hex: '#1e3a5f' },
    ],
    variants: [
      { size: 'S', stock: 8 },
      { size: 'M', stock: 12 },
      { size: 'L', stock: 10 },
      { size: 'XL', stock: 6 },
      { size: 'XXL', stock: 4 },
    ],
    images: [
      'https://images.pexels.com/photos/7828880/pexels-photo-7828880.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/14558637/pexels-photo-14558637.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/14558645/pexels-photo-14558645.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: false,
    isBestSeller: true,
  },
  {
    id: 'm2',
    slug: 'chemise-florale-ete',
    name: { fr: 'Chemise florale été', ar: 'قميص زهري صيفي' },
    description: {
      fr: "Chemise légère à motif floral, parfaite pour l'été. Tissu respirant et coupe décontractée.",
      ar: 'قميص خفيف بنقش زهري، مثالي للصيف. قماش مريح وقصة كاجوال.',
    },
    price: 2800,
    category: 'men',
    sizes: ['S', 'M', 'L', 'XL'],
    colors: [
      { name: { fr: 'Olive', ar: 'زيتي' }, hex: '#6b7c5a' },
      { name: { fr: 'Blanc', ar: 'أبيض' }, hex: '#ffffff' },
    ],
    variants: [
      { size: 'S', stock: 7 },
      { size: 'M', stock: 9 },
      { size: 'L', stock: 5 },
      { size: 'XL', stock: 3 },
    ],
    images: [
      'https://images.pexels.com/photos/2421356/pexels-photo-2421356.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/16062780/pexels-photo-16062780.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/10004175/pexels-photo-10004175.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: true,
    isBestSeller: false,
  },
  {
    id: 'm3',
    slug: 'veste-automne-noir',
    name: { fr: 'Veste automne noir', ar: 'سترة خريفية سوداء' },
    description: {
      fr: "Veste légère pour l'automne, style urbain et coupe moderne. Idéale pour un look décontracté chic.",
      ar: 'سترة خفيفة للخريف، ستايل حضري وقصة عصرية. مثالية لإطلالة كاجوال أنيقة.',
    },
    price: 4500,
    category: 'men',
    sizes: ['M', 'L', 'XL', 'XXL'],
    colors: [
      { name: { fr: 'Noir', ar: 'أسود' }, hex: '#1a1a1a' },
      { name: { fr: 'Gris', ar: 'رمادي' }, hex: '#8a8178' },
    ],
    variants: [
      { size: 'M', stock: 5 },
      { size: 'L', stock: 7 },
      { size: 'XL', stock: 4 },
      { size: 'XXL', stock: 2 },
    ],
    images: [
      'https://images.pexels.com/photos/16625349/pexels-photo-16625349.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/19225018/pexels-photo-19225018.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/17960004/pexels-photo-17960004.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: false,
    isBestSeller: false,
  },
  {
    id: 'm4',
    slug: 'ensemble-teal-modern',
    name: { fr: 'Ensemble teal moderne', ar: 'طقم فيروزي عصري' },
    description: {
      fr: "Ensemble coloré et moderne, parfait pour un look distingué. Veste et pull assortis.",
      ar: 'طقم ملون وعصري، مثالي لإطلالة مميزة. سترة وبلوزة متناسقتان.',
    },
    price: 5800,
    salePrice: 4600,
    category: 'men',
    sizes: ['S', 'M', 'L', 'XL'],
    colors: [
      { name: { fr: 'Olive', ar: 'زيتي' }, hex: '#6b7c5a' },
    ],
    variants: [
      { size: 'S', stock: 3 },
      { size: 'M', stock: 6 },
      { size: 'L', stock: 4 },
      { size: 'XL', stock: 2 },
    ],
    images: [
      'https://images.pexels.com/photos/6461703/pexels-photo-6461703.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/10034620/pexels-photo-10034620.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/14811235/pexels-photo-14811235.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: true,
    isBestSeller: false,
  },
  {
    id: 'k1',
    slug: 'costume-garcon-elegant',
    name: { fr: 'Costume garçon élégant', ar: 'بدلة أولاد أنيقة' },
    description: {
      fr: "Costume classique pour garçon, parfait pour les cérémonies. Coupe ajustée et tissu de qualité.",
      ar: 'بدلة كلاسيكية للأولاد، مثالية للمناسبات. قصة مضبوطة وقماش عالي الجودة.',
    },
    price: 4200,
    category: 'kids',
    sizes: ['34', '36', '38', '40'],
    colors: [
      { name: { fr: 'Noir', ar: 'أسود' }, hex: '#1a1a1a' },
      { name: { fr: 'Bleu marine', ar: 'كحلي' }, hex: '#1e3a5f' },
    ],
    variants: [
      { size: '34', stock: 5 },
      { size: '36', stock: 7 },
      { size: '38', stock: 4 },
      { size: '40', stock: 3 },
    ],
    images: [
      'https://images.pexels.com/photos/30690923/pexels-photo-30690923.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/11312739/pexels-photo-11312739.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/30690925/pexels-photo-30690925.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: false,
    isBestSeller: true,
  },
  {
    id: 'k2',
    slug: 'ensemble-bebe-denim',
    name: { fr: 'Ensemble bébé denim', ar: 'طقم أطفال دنيم' },
    description: {
      fr: "Ensemble denim pour bébé, confortable et stylé. Parfait pour les sorties en famille.",
      ar: 'طقم دنيم للأطفال، مريح وأنيق. مثالي للخروج مع العائلة.',
    },
    price: 2400,
    category: 'kids',
    sizes: ['34', '36', '38'],
    colors: [
      { name: { fr: 'Bleu marine', ar: 'كحلي' }, hex: '#1e3a5f' },
    ],
    variants: [
      { size: '34', stock: 8 },
      { size: '36', stock: 6 },
      { size: '38', stock: 5 },
    ],
    images: [
      'https://images.pexels.com/photos/33018404/pexels-photo-33018404.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/1651888/pexels-photo-1651888.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/30690930/pexels-photo-30690930.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: true,
    isBestSeller: false,
  },
  {
    id: 'k3',
    slug: 'robe-fille-florale',
    name: { fr: 'Robe fille florale', ar: 'فستان بنات مزهر' },
    description: {
      fr: "Robe légère et colorée pour fille. Tissu doux et confortable pour tous les jours.",
      ar: 'فستان خفيف وملون للبنات. قماش ناعم ومريح لكل يوم.',
    },
    price: 2200,
    salePrice: 1700,
    category: 'kids',
    sizes: ['34', '36', '38', '40'],
    colors: [
      { name: { fr: 'Rose poudré', ar: 'وردي' }, hex: '#e8c4c0' },
      { name: { fr: 'Blanc', ar: 'أبيض' }, hex: '#ffffff' },
    ],
    variants: [
      { size: '34', stock: 6 },
      { size: '36', stock: 4 },
      { size: '38', stock: 5 },
      { size: '40', stock: 3 },
    ],
    images: [
      'https://images.pexels.com/photos/15359697/pexels-photo-15359697.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/8084066/pexels-photo-8084066.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/8084232/pexels-photo-8084232.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: false,
    isBestSeller: true,
  },
  {
    id: 'k4',
    slug: 'tracksuit-garcon-sport',
    name: { fr: 'Tracksuit garçon sport', ar: 'بدلة رياضية للأولاد' },
    description: {
      fr: "Ensemble sport confortable pour garçon. Parfait pour le quotidien et les activités en plein air.",
      ar: 'طقم رياضي مريح للأولاد. مثالي للاستخدام اليومي والأنشطة الخارجية.',
    },
    price: 2600,
    category: 'kids',
    sizes: ['34', '36', '38', '40', '42'],
    colors: [
      { name: { fr: 'Noir', ar: 'أسود' }, hex: '#1a1a1a' },
      { name: { fr: 'Gris', ar: 'رمادي' }, hex: '#8a8178' },
    ],
    variants: [
      { size: '34', stock: 7 },
      { size: '36', stock: 5 },
      { size: '38', stock: 6 },
      { size: '40', stock: 4 },
      { size: '42', stock: 2 },
    ],
    images: [
      'https://images.pexels.com/photos/19900239/pexels-photo-19900239.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/10951814/pexels-photo-10951814.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/8083844/pexels-photo-8083844.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: true,
    isBestSeller: false,
  },
  {
    id: 'a1',
    slug: 'sac-a-main-cuir',
    name: { fr: 'Sac à main cuir', ar: 'حقيبة يد جلدية' },
    description: {
      fr: "Sac à main en cuir synthétique de qualité, élégant et fonctionnel. Spacieux avec compartiments multiples.",
      ar: 'حقيبة يد من جلد صناعي عالي الجودة، أنيقة وعملية. واسعة بجيوب متعددة.',
    },
    price: 3600,
    category: 'accessories',
    sizes: ['One Size'],
    colors: [
      { name: { fr: 'Camel', ar: 'جمل' }, hex: '#c19a6b' },
      { name: { fr: 'Noir', ar: 'أسود' }, hex: '#1a1a1a' },
      { name: { fr: 'Bordeaux', ar: 'خمري' }, hex: '#722f37' },
    ],
    variants: [
      { size: 'One Size', stock: 15 },
    ],
    images: [
      'https://images.pexels.com/photos/17663259/pexels-photo-17663259.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/8396306/pexels-photo-8396306.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/31996023/pexels-photo-31996023.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: false,
    isBestSeller: true,
  },
  {
    id: 'a2',
    slug: 'lunettes-soleil-style',
    name: { fr: 'Lunettes de soleil style', ar: 'نظارات شمسية أنيقة' },
    description: {
      fr: "Lunettes de soleil tendance, protection UV400. Monture légère et durable.",
      ar: 'نظارات شمسية عصرية، حماية UV400. إطار خفيف ومتين.',
    },
    price: 1800,
    salePrice: 1200,
    category: 'accessories',
    sizes: ['One Size'],
    colors: [
      { name: { fr: 'Noir', ar: 'أسود' }, hex: '#1a1a1a' },
      { name: { fr: 'Camel', ar: 'جمل' }, hex: '#c19a6b' },
    ],
    variants: [
      { size: 'One Size', stock: 20 },
    ],
    images: [
      'https://images.pexels.com/photos/16255152/pexels-photo-16255152.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/16255150/pexels-photo-16255150.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/26588341/pexels-photo-26588341.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: true,
    isBestSeller: false,
  },
  {
    id: 'a3',
    slug: 'bijoux-set-elegant',
    name: { fr: "Set de bijoux élégant", ar: 'طقم مجوهرات أنيق' },
    description: {
      fr: "Set de bijoux: collier et boucles d'oreilles assortis. Placé or, parfait pour offrir.",
      ar: 'طقم مجوهرات: قلادة وأقراط متناسقة. مطلية بالذهب، مثالية للإهداء.',
    },
    price: 2400,
    category: 'accessories',
    sizes: ['One Size'],
    colors: [
      { name: { fr: 'Or', ar: 'ذهبي' }, hex: '#d4af37' },
    ],
    variants: [
      { size: 'One Size', stock: 12 },
    ],
    images: [
      'https://images.pexels.com/photos/33806932/pexels-photo-33806932.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/13759811/pexels-photo-13759811.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/784371/pexels-photo-784371.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: false,
    isBestSeller: true,
  },
  {
    id: 'a4',
    slug: 'ceinture-cuir-premium',
    name: { fr: 'Ceinture cuir premium', ar: 'حزام جلدي فاخر' },
    description: {
      fr: "Ceinture en cuir véritable, boucle élégante. Un accessoire indispensable pour toute tenue.",
      ar: 'حزام من جلد طبيعي، إبزيم أنيق. إكسسوار لا غنى عنه لكل إطلالة.',
    },
    price: 1600,
    category: 'accessories',
    sizes: ['One Size'],
    colors: [
      { name: { fr: 'Noir', ar: 'أسود' }, hex: '#1a1a1a' },
      { name: { fr: 'Camel', ar: 'جمل' }, hex: '#c19a6b' },
    ],
    variants: [
      { size: 'One Size', stock: 18 },
    ],
    images: [
      'https://images.pexels.com/photos/8989584/pexels-photo-8989584.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/20590954/pexels-photo-20590954.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
      'https://images.pexels.com/photos/38549896/pexels-photo-38549896.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    ],
    isNew: true,
    isBestSeller: false,
  },
];

export function getProductBySlug(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}

export function getProductsByCategory(category: string): Product[] {
  return products.filter((p) => p.category === category);
}

export function getNewArrivals(): Product[] {
  return products.filter((p) => p.isNew);
}

export function getBestSellers(): Product[] {
  return products.filter((p) => p.isBestSeller);
}

export function getRelatedProducts(product: Product, limit = 4): Product[] {
  return products
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, limit);
}

export function searchProducts(query: string): Product[] {
  const q = query.toLowerCase();
  return products.filter(
    (p) =>
      p.name.fr.toLowerCase().includes(q) ||
      p.name.ar.includes(query) ||
      p.description.fr.toLowerCase().includes(q)
  );
}
