import { BrandLoading } from '@/components/ui/brand-loading';

/** Route-level loading fallback for the authenticated app (Suspense boundary). */
export default function AppLoading() {
  return <BrandLoading />;
}
