import { Hero } from '@/components/home/Hero';
import { TripFinder } from '@/components/home/TripFinder';
import { Categories } from '@/components/home/Categories';
import { PopularPackages } from '@/components/home/PopularPackages';
import { TourGuidePreview } from '@/components/home/TourGuidePreview';
import { TouristMap3D } from '@/components/home/TouristMap3D';
import { GallerySection } from '@/components/home/GallerySection';
import { Testimonials } from '@/components/home/Testimonials';
import { FaqSection } from '@/components/home/FaqSection';
import { getCategories, getCategoryCounts, getFaqs, getFeaturedPackages, getGallery, getPackages, getTestimonials } from '@/lib/data';
import { toFinderTrip } from '@/lib/tripFinder';
import { toCard } from '@/lib/cards';

export const revalidate = 60;

export default async function HomePage() {
  const [categories, counts, featured, gallery, testimonials, faqs, packages] = await Promise.all([getCategories(), getCategoryCounts(), getFeaturedPackages(), getGallery(), getTestimonials(), getFaqs(), getPackages()]);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <TripFinder trips={packages.map((p) => toFinderTrip(p, today))} />
      <Hero />
      <Categories categories={categories} counts={counts} />
      <PopularPackages packages={featured.map(toCard)} destinations={gallery.length} />
      <TourGuidePreview />
      <TouristMap3D />
      <GallerySection items={gallery} />
      <Testimonials items={testimonials} />
      <FaqSection faqs={faqs} />
    </>
  );
}

