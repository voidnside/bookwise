import { redirect } from 'next/navigation';

/** The appointments list moved to the calendar view. */
export default function DashboardPage() {
  redirect('/calendar');
}
