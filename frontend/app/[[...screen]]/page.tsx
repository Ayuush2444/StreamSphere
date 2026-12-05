import { Suspense } from 'react';
import { Application } from '../../components/application';

export default function Page() {
  return <Suspense fallback={<main className="shell">Loading StreamSphere…</main>}><Application/></Suspense>;
}
