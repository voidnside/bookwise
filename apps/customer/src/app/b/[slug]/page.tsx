import { businesses, db, services } from '@voidnside/db';
import { and, eq } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookingWidget } from '@/components/BookingWidget';
import { BUSINESS_URL, MARKETING_URL } from '@/lib/urls';

export const dynamic = 'force-dynamic';

function formatPrice(priceCents: number | null): string {
  if (priceCents === null) return 'Contact for pricing';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
    priceCents / 100,
  );
}

export default async function BusinessPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const businessRows = await db.select().from(businesses).where(eq(businesses.slug, slug)).limit(1);
  if (businessRows.length === 0) notFound();
  const business = businessRows[0];

  const serviceRows = await db
    .select()
    .from(services)
    .where(and(eq(services.businessId, business.id), eq(services.isActive, true)));

  return (
    <main className="flex flex-1 flex-col pb-16">
      <header className="flex items-center justify-between py-6">
        <Link href={MARKETING_URL} className="text-xl font-bold tracking-tight text-indigo-600">
          Bookwise
        </Link>
        <Link
          href={`${BUSINESS_URL}/login`}
          className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
        >
          Owner login
        </Link>
      </header>

      <section className="pb-8">
        <h1 className="text-3xl font-bold tracking-tight">{business.name}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Times shown in {business.timezone.replace(/_/g, ' ')}
        </p>
      </section>

      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500">
          Choose a service
        </h2>
        {serviceRows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-zinc-500">
            This business hasn&apos;t listed any services yet.
          </div>
        ) : (
          <div className="grid gap-4">
            {serviceRows.map((service) => (
              <div
                key={service.id}
                className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold">{service.name}</h3>
                  <span className="text-sm font-medium text-zinc-700">
                    {formatPrice(service.priceCents)}
                  </span>
                </div>
                {service.description && (
                  <p className="mt-1 text-sm text-zinc-600">{service.description}</p>
                )}
                <div className="mt-1 text-sm text-zinc-500">{service.durationMinutes} min</div>

                <BookingWidget
                  businessSlug={business.slug}
                  businessId={business.id}
                  service={service}
                  timezone={business.timezone}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
