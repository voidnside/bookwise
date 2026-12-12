import { redirect } from 'next/navigation';

/** Settings moved to the Business page. */
export default function SettingsPage() {
  redirect('/business');
}
