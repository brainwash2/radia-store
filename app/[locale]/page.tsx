import { getNewArrivals, getBestSellers } from '@/lib/products/queries';
import { HomeContent } from '@/components/home-content';

export default async function HomePage() {
  const [newArrivals, bestSellers] = await Promise.all([
    getNewArrivals(4),
    getBestSellers(4),
  ]);
  return <HomeContent newArrivals={newArrivals} bestSellers={bestSellers} />;
}