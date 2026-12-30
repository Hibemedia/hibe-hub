import { PageHeader } from "@/components/PageHeader";
import { useState } from "react";
import { PeriodSelect } from "@/components/PeriodSelect";
import { KpiBand, DailyChart, NetworkBreakdown, TopVideoList, EmptyState, PeriodSummary } from "@/components/StatsOverview";
import { useClientStats } from "@/hooks/useClientStats";
import { PeriodKey } from "@/lib/stats";
import { SyncButtons } from "@/components/SyncButtons";
import { useViewAs } from "@/context/ViewAs";
import { MonthNote } from "@/components/MonthNote";

export default function Performance() {
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const viewAs = useViewAs();
  const { data, isLoading } = useClientStats(period);
  const stats = data?.stats ?? [];
  const range = data?.range;

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:space-y-5 md:p-8">
      <div className="flex flex-col gap-4">
        <PageHeader title="Resultaten" />
        <div className="flex flex-wrap items-center gap-2">{!viewAs && <SyncButtons />}<PeriodSelect value={period} onChange={setPeriod} /></div>
      </div>

      {!isLoading && !data?.client ? (
        <section className="rounded-lg bg-card"><EmptyState text="Nog geen data. Je account is nog niet aan een klant gekoppeld." /></section>
      ) : (
        <>
          <MonthNote />
          <KpiBand stats={stats} range={range!} loading={isLoading || !range} />
          {range && <DailyChart stats={stats} range={range} />}
          {range && <NetworkBreakdown stats={stats} range={range} />}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <TopVideoList videos={data?.videos ?? []} limit={10} className="lg:col-span-2" />
            <section className="space-y-2 lg:pt-1">
              <h2 className="text-base font-semibold">Samenvatting</h2>
              {range && <PeriodSummary stats={stats} range={range} videos={data?.videos ?? []} />}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
