import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getTrialWindow } from "./types";
import type { NoteSection } from "./types";

export type NotesResponse =
  | { status: "open"; reason: "admin" | "premium" | "trial"; endsAt: string | null; sections: NoteSection[] }
  | { status: "trial-available" }
  | { status: "locked"; reason: "trial-used" };

async function loadSections(slug: string): Promise<NoteSection[] | null> {
  if (slug === "apple") return (await import("./apple.server")).appleFull;
  return null;
}

/** Full crop notes: admin / members always; others get one 15-minute trial per account, ever. */
export const openCropNotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ slug: z.string().min(1).max(40), startTrial: z.boolean() }).parse(input))
  .handler(async ({ data, context }): Promise<NotesResponse> => {
    const sections = await loadSections(data.slug);
    if (!sections) throw new Error("Notes not found");

    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError) throw new Error("Could not verify notes access");
    if (isAdmin === true) return { status: "open", reason: "admin", endsAt: null, sections };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = Date.now();
    const { data: row, error: readError } = await supabaseAdmin
      .from("note_access")
      .select("trial_started_at, premium_until")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (readError) throw new Error("Could not read notes access");

    if (row?.premium_until && Date.parse(row.premium_until) > now) {
      return { status: "open", reason: "premium", endsAt: row.premium_until, sections };
    }

    let startedAt = row?.trial_started_at ?? null;
    if (!startedAt) {
      if (!data.startTrial) return { status: "trial-available" };
      const { error: insertError } = await supabaseAdmin.from("note_access").upsert(
        { user_id: context.userId, trial_started_at: new Date(now).toISOString() },
        { onConflict: "user_id", ignoreDuplicates: true },
      );
      if (insertError) throw new Error("Could not start trial");

      // Re-read after the conflict-safe insert so concurrent requests cannot reset the trial clock.
      const { data: stored, error: storedError } = await supabaseAdmin
        .from("note_access")
        .select("trial_started_at")
        .eq("user_id", context.userId)
        .single();
      if (storedError || !stored?.trial_started_at) throw new Error("Could not confirm trial access");
      startedAt = stored.trial_started_at;
    }

    const trial = getTrialWindow(startedAt, now);
    if (trial.status === "active") {
      return { status: "open", reason: "trial", endsAt: trial.endsAt, sections };
    }
    if (trial.status === "available") return { status: "trial-available" };
    return { status: "locked", reason: "trial-used" };
  });
