"use client";

import { useCallback, useEffect, useState } from "react";
import { Empty } from "@/components/app/empty";
import { AdminTabs } from "@/components/app/admin/admin-tabs";
import { PayoutCard, type AdminPayout, type PayoutStatus as Status } from "@/components/app/admin/payout-card";
import { formatUsd } from "@/components/xtream/money";
import { PillTabs } from "@/components/ui/tabs";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

/**
 * Payouts (2026-12-07). Cash-outs go straight into people's WorldStreet
 * balance with nobody looking, so the ones that need a look wait here:
 * cash-outs from before the caps, and accounts under review. Each shows
 * where that person's points came from, so watching and playing can be
 * told apart from farming, then Pay or Refuse. Platform admins only.
 */

const EYEBROW = "caps font-mono text-[10.5px] text-muted-foreground";
const TILE = "rounded-panel bg-surface";

type Envelope<T> = { success: boolean; data: T };

export default function PayoutsPage() {
  const { user, isLoading } = useAuth();
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [status, setStatus] = useState<Status>("held");
  const [rows, setRows] = useState<AdminPayout[] | null>(null);
  const [today, setToday] = useState<{ paidUsdMinor: number; limitUsdMinor: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    apiFetch<Envelope<{ admin: boolean }>>("/api/admin/me")
      .then((r) => !cancelled && setAdmin(r.data.admin))
      .catch(() => !cancelled && setAdmin(false));
    return () => {
      cancelled = true;
    };
  }, [user]);

  const load = useCallback(async (s: Status) => {
    try {
      const r = await apiFetch<Envelope<{ payouts: AdminPayout[]; today: { paidUsdMinor: number; limitUsdMinor: number } }>>(`/api/admin/payouts?status=${s}`);
      setRows(r.data.payouts);
      setToday(r.data.today);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The payouts didn't load");
    }
  }, []);

  useEffect(() => {
    if (!admin) return;
    const t = setTimeout(() => void load(status), 0);
    return () => clearTimeout(t);
  }, [admin, status, load]);

  const done = (id: string) => setRows((rs) => rs?.filter((r) => r.id !== id) ?? null);

  if (isLoading || (user && admin === null)) {
    return (
      <Shell>
        <div className="h-[60vh] animate-pulse rounded-panel bg-surface" />
      </Shell>
    );
  }

  if (!user || !admin) {
    return (
      <Empty
        className="min-h-screen"
        scene="locked"
        title="Admins only"
        body="Payouts are checked by Xtream's team."
        goLive={false}
        action={{ label: "Back home", href: "/" }}
      />
    );
  }

  const total = (rows ?? []).reduce((n, r) => n + r.usdMinor, 0);

  return (
    <Shell>
      <AdminTabs current="payouts" />
      <header className="mb-6 md:mb-8">
        <p className={EYEBROW}>Money</p>
        <h1 className="mt-2 font-wide text-[clamp(2rem,4.2vw,3.4rem)] leading-[0.98] font-bold tracking-[-0.04em] text-balance">Payouts</h1>
        <p className="mt-3 max-w-[62ch] text-[15px] leading-relaxed text-muted-foreground">
          Cash-outs go straight into people&apos;s WorldStreet balance. The ones below are waiting for you: asked for before the new rules, or from an account
          under review. Check where the points came from, then pay or refuse.
        </p>
      </header>

      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <PillTabs
          label="Payout status"
          items={[
            { id: "held" as const, label: "Waiting for you", count: status === "held" && rows ? rows.length || null : null },
            { id: "pending" as const, label: "Going out" },
            { id: "paid" as const, label: "Paid" },
            { id: "failed" as const, label: "Refused or failed" },
          ]}
          value={status}
          onChange={(s) => {
            setRows(null);
            setStatus(s);
          }}
        />
        {today && (
          <p className="text-[13px] text-muted-foreground">
            Paid today <span className="font-money text-value">{formatUsd(today.paidUsdMinor)}</span> of{" "}
            <span className="font-money">{formatUsd(today.limitUsdMinor)}</span>
          </p>
        )}
      </div>

      {error && <p className="mb-4 rounded-[12px] bg-chili/[0.12] px-4 py-3 text-[13px] text-chili-hi">{error}</p>}

      {rows === null ? (
        <div className="grid gap-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-52 animate-pulse rounded-panel bg-surface" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className={TILE}>
          <Empty
            scene={status === "held" ? "cleared" : "wallet"}
            title={status === "held" ? "Nothing waiting" : "Nothing here"}
            body={status === "held" ? "Every cash-out has been checked." : "No payouts with this status yet."}
            goLive={false}
          />
        </div>
      ) : (
        <>
          {status === "held" && (
            <p className="mb-3 text-[13px] text-muted-foreground">
              {rows.length} waiting · <span className="font-money text-value">{formatUsd(total)}</span> in all
            </p>
          )}
          <ul className="grid gap-3">
            {rows.map((p) => (
              <PayoutCard key={p.id} payout={p} onDone={() => done(p.id)} onError={setError} />
            ))}
          </ul>
        </>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen px-4 pt-6 pb-24 md:px-8 md:pt-10">
      <div className="mx-auto max-w-[980px]">{children}</div>
    </div>
  );
}
