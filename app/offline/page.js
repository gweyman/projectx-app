'use client';

import { useRouter } from 'next/navigation';
import OfflineScreen from '@/components/OfflineScreen';

export default function OfflinePage() {
  const router = useRouter();
  return <OfflineScreen onRetry={() => { if (typeof navigator !== 'undefined' && navigator.onLine === false) return; router.push('/dashboard'); }} />;
}
