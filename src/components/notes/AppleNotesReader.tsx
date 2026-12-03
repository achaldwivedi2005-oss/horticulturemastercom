import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, BookOpen, Clock, LockKeyhole, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/site/StatusBadge";
import { NoteSections, Rich } from "@/components/notes/NoteRenderer";
import { PomeDiagram } from "@/components/notes/NoteDiagrams";
import { useAuth } from "@/hooks/use-auth";
import { appleShort } from "@/lib/notes/apple-short";
import { openCropNotes } from "@/lib/notes/notes.functions";
import type { NotesResponse } from "@/lib/notes/notes.functions";
import { notePlans } from "@/lib/notes/types";
import { fruitGroups } from "@/lib/fruits";

type ReaderTab = "quick" | "jrf" | "srf";

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const remaining = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remaining}`;
}

export function AppleNotesReader({ slug }: { slug: string }) {
  const { user, loading: authLoading } = useAuth();
  const requestNotes = useServerFn(openCropNotes);
  const [tab, setTab] = useState<ReaderTab>("quick");
  const [access, setAccess] = useState<NotesResponse | null>(null);
  const [accessLoading, setAccessLoading] = useState(false);
  const [accessError, setAccessError] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [tabHidden, setTabHidden] = useState(false);
  const appleImage = fruitGroups.flatMap((group) => group.fruits).find((fruit) => fruit.name === "Apple")?.image;

  const loadAccess = async (startTrial: boolean) => {
    setAccessLoading(true);
    setAccessError(false);
    try {
      const result = await requestNotes({ data: { slug, startTrial } });
      setAccess(result);
    } catch {
      setAccessError(true);
    } finally {
      setAccessLoading(false);
    }
  };

  const selectTab = (next: ReaderTab) => {
    setTab(next);
    if (next === "jrf" && user) void loadAccess(false);
  };

  const startTrial = () => {
    void loadAccess(true);
  };

  useEffect(() => {
    if (user) return;
    setAccess(null);
    setAccessError(false);
    setAccessLoading(false);
  }, [user?.id]);

  useEffect(() => {
    if (access?.status !== "open" || access.reason !== "trial" || !access.endsAt) return;

    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((Date.parse(access.endsAt ?? "") - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) setAccess({ status: "locked", reason: "trial-used" });
    };

    updateRemaining();
    const intervalId = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(intervalId);
  }, [access]);

  useEffect(() => {
    const updateVisibility = () => setTabHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", updateVisibility);
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  useEffect(() => {
    if (access?.status !== "open") return;
    const preventShortcuts = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (["c", "p", "s"].includes(event.key.toLowerCase())) event.preventDefault();
    };
    document.addEventListener("keydown", preventShortcuts);
    return () => document.removeEventListener("keydown", preventShortcuts);
  }, [access?.status]);

  if (slug !== "apple") {
    return (
      <section className="container-page py-12">
        <div className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-6 text-center">
          <h1 className="font-display text-2xl font-bold">Notes not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">This crop’s notes are not available yet.</p>
          <Button asChild variant="outline" className="mt-5">
            <Link to="/notes"><ArrowLeft /> Back to notes</Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <main className="container-page py-8 md:py-12">
      <style>{`@media print { .notes-protected-content { display: none !important; } .notes-print-warning { display: block !important; } }`}</style>
      <Link to="/fruit-science" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
        <ArrowLeft className="size-4" /> All fruit crops
      </Link>

      <header className="mb-8 grid items-center gap-5 rounded-2xl border border-border bg-card p-5 sm:grid-cols-[7rem_1fr] sm:p-7">
        <div className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-photo-tile p-2">
          {appleImage && <img src={appleImage} alt="Apple" className="size-full object-contain" />}
        </div>
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <StatusBadge status="active" label="Fruit Science" />
            <StatusBadge status="active" label="Public quick notes" />
          </div>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">Apple</h1>
          <p className="mt-2 text-base text-muted-foreground"><Rich text={appleShort.botanical} /></p>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Public quick revision, detailed ICAR JRF notes with one 15-minute account trial, and ICAR SRF notes coming soon.
          </p>
        </div>
      </header>

      <div className="mb-6 flex flex-wrap gap-2 border-b border-border pb-3" role="tablist" aria-label="Apple notes sections">
        <Button type="button" role="tab" aria-selected={tab === "quick"} variant={tab === "quick" ? "default" : "outline"} onClick={() => selectTab("quick")}>
          <BookOpen /> Quick revision
        </Button>
        <Button type="button" role="tab" aria-selected={tab === "jrf"} variant={tab === "jrf" ? "default" : "outline"} onClick={() => selectTab("jrf")}>
          <LockKeyhole /> ICAR JRF
        </Button>
        <Button type="button" role="tab" aria-selected={tab === "srf"} variant={tab === "srf" ? "default" : "outline"} onClick={() => selectTab("srf")}>
          ICAR SRF <StatusBadge status="soon" label="Soon" />
        </Button>
      </div>

      {tab === "quick" && <QuickRevision />}

      {tab === "srf" && (
        <section className="rounded-2xl border border-border bg-card p-6 md:p-8">
          <StatusBadge status="soon" label="ICAR SRF notes coming soon" />
          <h2 className="mt-4 font-display text-2xl font-bold">Advanced Apple notes</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            The SRF set will be added separately. The current public quick-revision notes remain available without signing in.
          </p>
        </section>
      )}

      {tab === "jrf" && (
        <section className="space-y-5">
          {authLoading ? (
            <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">Checking your account…</div>
          ) : !user ? (
            <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
              <div className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary"><LockKeyhole /></div>
              <h2 className="mt-4 font-display text-2xl font-bold">Sign in to open ICAR JRF notes</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
                Your single 15-minute preview is tied to your account. Quick revision stays public.
              </p>
              <Button asChild variant="hero" className="mt-5">
                <Link to="/auth" search={{ redirect: `/notes/${slug}` }}>Sign in to continue</Link>
              </Button>
            </div>
          ) : accessLoading ? (
            <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">Loading your notes access…</div>
          ) : accessError ? (
            <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6">
              <h2 className="font-display text-xl font-bold">Notes are temporarily unavailable</h2>
              <p className="mt-2 text-sm text-muted-foreground">Please try again in a moment.</p>
              <Button type="button" variant="outline" className="mt-4" onClick={() => void loadAccess(false)}>Try again</Button>
            </div>
          ) : access?.status === "open" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <ShieldCheck className="size-5 text-primary" />
                  {access.reason === "trial" ? "Your one-time preview is active" : "Full JRF notes access"}
                </div>
                {access.reason === "trial" && (
                  <span className="inline-flex items-center gap-2 rounded-md bg-card px-3 py-1.5 font-mono text-sm font-semibold" aria-live="polite">
                    <Clock className="size-4" /> {formatTime(secondsLeft)}
                  </span>
                )}
              </div>
              <div
                className={`notes-protected-content relative overflow-hidden rounded-2xl ${tabHidden ? "pointer-events-none select-none blur-md" : "select-none"}`}
                onCopy={(event) => event.preventDefault()}
                onContextMenu={(event) => event.preventDefault()}
              >
                <div className="relative z-0"><NoteSections sections={access.sections} /></div>
                {access.reason === "trial" && (
                  <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center overflow-hidden opacity-10" aria-hidden="true">
                    <span className="rotate-[-24deg] whitespace-nowrap text-2xl font-extrabold text-muted-foreground">HORTICULTURE MASTER · PERSONAL STUDY</span>
                  </div>
                )}
              </div>
              {tabHidden && <p className="rounded-lg bg-muted p-3 text-center text-sm text-muted-foreground">Notes are hidden while this tab is inactive.</p>}
              <p className="notes-print-warning hidden text-sm">Apple JRF notes are available in the on-site reader.</p>
            </>
          ) : access?.status === "trial-available" ? (
            <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
              <div className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary"><Clock /></div>
              <h2 className="mt-4 font-display text-2xl font-bold">Start your one-time 15-minute preview</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
                The preview starts when you choose the button. It is available once per signed-in account.
              </p>
              <Button type="button" variant="hero" className="mt-5" onClick={startTrial}>Start 15-minute preview</Button>
            </div>
          ) : access?.status === "locked" ? (
            <MembershipPlans />
          ) : (
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="font-display text-xl font-bold">Your notes access</h2>
              <p className="mt-2 text-sm text-muted-foreground">Check whether your preview is available or has already been used.</p>
              <Button type="button" variant="outline" className="mt-4" onClick={() => void loadAccess(false)}>Check access</Button>
            </div>
          )}
        </section>
      )}

      <p className="mt-8 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
        Notes are for on-site study and are not offered as downloads. Browser protections can discourage copying and printing, but cannot block screenshots or photos taken with another device.
      </p>
    </main>
  );
}

function QuickRevision() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-5 md:p-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-bold">Exam facts</h2>
          <span className="rounded-md bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">Public</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {appleShort.facts.map(([label, value]) => (
            <article key={label} className="rounded-xl border border-border bg-background p-4">
              <h3 className="text-xs font-bold uppercase text-muted-foreground">{label}</h3>
              <p className="mt-2 text-sm font-medium leading-relaxed"><Rich text={value} /></p>
            </article>
          ))}
        </div>
      </section>

      <PomeDiagram />

      <section className="rounded-2xl border border-border bg-card p-5 md:p-7">
        <h2 className="mb-4 font-display text-2xl font-bold">High-yield one-liners</h2>
        <ol className="grid gap-3 md:grid-cols-2">
          {appleShort.oneLiners.map((line, index) => (
            <li key={line} className="flex gap-3 rounded-xl bg-secondary/60 p-4 text-sm leading-relaxed">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{index + 1}</span>
              <span><Rich text={line} /></span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function MembershipPlans() {
  return (
    <div className="space-y-5 rounded-2xl border border-border bg-card p-6 md:p-8">
      <div className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary"><LockKeyhole /></div>
      <div>
        <h2 className="font-display text-2xl font-bold">Your preview has ended</h2>
        <p className="mt-2 text-sm text-muted-foreground">Choose a membership plan to continue reading the full ICAR JRF notes.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {notePlans.map((plan) => (
          <article key={plan.id} className="rounded-xl border border-border bg-background p-5">
            <h3 className="font-semibold">{plan.label}</h3>
            <p className="mt-2 font-display text-3xl font-extrabold">₹{plan.price}<span className="ml-1 font-sans text-sm font-medium text-muted-foreground">/ {plan.period}</span></p>
            <p className="mt-2 text-sm text-muted-foreground">{plan.note}</p>
          </article>
        ))}
      </div>
      <p className="rounded-lg bg-muted p-4 text-sm leading-relaxed text-muted-foreground">
        Membership payment and activation are not connected yet. The prices above are shown for reference; no payment can be taken from this page yet.
      </p>
    </div>
  );
}