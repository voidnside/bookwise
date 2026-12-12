import { getAvailableStarts } from '@voidnside/availability';
import { loadSchedule } from '@voidnside/booking';
import { appointments, businesses, db, services } from '@voidnside/db';
import { and, eq } from 'drizzle-orm';
import { type NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * GET /api/availability?date=YYYY-MM-DD&serviceId=uuid[&exclude=appointmentId]
 *
 * Owner-scoped slot list for the create/reschedule forms. `exclude` ignores
 * one of the caller's own appointments (so moving it doesn't block itself).
 * 401 when signed out, 404 for anything outside the caller's own business.
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = request.nextUrl;
  const date = searchParams.get('date');
  const serviceId = searchParams.get('serviceId');
  const exclude = searchParams.get('exclude');
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'Invalid date' }, { status: 400 });
  }
  if (!serviceId) {
    return NextResponse.json({ error: 'serviceId is required' }, { status: 400 });
  }

  const businessRows = await db
    .select()
    .from(businesses)
    .where(eq(businesses.ownerId, user.id))
    .limit(1);
  const business = businessRows[0];
  if (!business) return NextResponse.json({ error: 'Business not found' }, { status: 404 });

  // The excluded appointment must belong to this owner's business.
  let excludeId: string | undefined;
  if (exclude) {
    const apptRows = await db
      .select({ id: appointments.id })
      .from(appointments)
      .where(and(eq(appointments.id, exclude), eq(appointments.businessId, business.id)))
      .limit(1);
    if (apptRows.length === 0) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }
    excludeId = apptRows[0].id;
  }

  const serviceRows = await db
    .select()
    .from(services)
    .where(and(eq(services.id, serviceId), eq(services.businessId, business.id)))
    .limit(1);
  if (serviceRows.length === 0) {
    return NextResponse.json({ error: 'Service not found' }, { status: 404 });
  }

  const loaded = await loadSchedule(business.id, excludeId);
  if (!loaded) return NextResponse.json({ error: 'Business not found' }, { status: 404 });

  const starts = getAvailableStarts(
    loaded.schedule,
    date,
    serviceRows[0].durationMinutes,
    Date.now(),
  );
  return NextResponse.json({
    date,
    timezone: business.timezone,
    durationMinutes: serviceRows[0].durationMinutes,
    starts,
  });
}
