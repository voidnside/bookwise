import { getAvailableStarts, getBookableDates } from '@voidnside/availability';
import { loadSchedule } from '@voidnside/booking';
import { businesses, db, services } from '@voidnside/db';
import { and, eq } from 'drizzle-orm';
import { type NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * GET /api/availability?slug=acme&serviceId=uuid[&date=YYYY-MM-DD]
 *
 * Without `date`: returns the bookable dates for the date picker.
 * With `date`:    returns the start timestamps (epoch ms) for that day.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const slug = searchParams.get('slug');
  const serviceId = searchParams.get('serviceId');
  const date = searchParams.get('date');

  if (!slug || !serviceId) {
    return NextResponse.json({ error: 'slug and serviceId are required' }, { status: 400 });
  }

  const businessRows = await db.select().from(businesses).where(eq(businesses.slug, slug)).limit(1);
  if (businessRows.length === 0) {
    return NextResponse.json({ error: 'Business not found' }, { status: 404 });
  }
  const business = businessRows[0];

  const serviceRows = await db
    .select()
    .from(services)
    .where(
      and(
        eq(services.id, serviceId),
        eq(services.businessId, business.id),
        eq(services.isActive, true),
      ),
    )
    .limit(1);
  if (serviceRows.length === 0) {
    return NextResponse.json({ error: 'Service not found' }, { status: 404 });
  }
  const service = serviceRows[0];

  const loaded = await loadSchedule(business.id);
  if (!loaded) {
    return NextResponse.json({ error: 'Business not found' }, { status: 404 });
  }
  const { schedule } = loaded;

  const now = Date.now();

  if (date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: 'Invalid date' }, { status: 400 });
    }
    const starts = getAvailableStarts(schedule, date, service.durationMinutes, now);
    return NextResponse.json({
      date,
      timezone: schedule.timezone,
      durationMinutes: service.durationMinutes,
      starts,
    });
  }

  const dates = getBookableDates(schedule, service.durationMinutes, now);
  return NextResponse.json({
    timezone: schedule.timezone,
    durationMinutes: service.durationMinutes,
    dates,
  });
}
