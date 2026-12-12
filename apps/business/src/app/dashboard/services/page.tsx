import { redirect } from 'next/navigation';

/** Services moved to the Business page. */
export default function ServicesPage() {
  redirect('/business');
}
