import "@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const FROM_EMAIL = "Silicon Pulse V2.0 <noreply@siliconpulse.online>";
const SITE_URL = "https://siliconpulse.online";
const SILICON_PULSE_LOGO_URL =
  "https://eaxwhqhvotrllvhhdkuk.supabase.co/storage/v1/object/public/email-assets/1SP%20Logo%2001%20Orange.png";
const SB_LOGO_URL =
  "https://eaxwhqhvotrllvhhdkuk.supabase.co/storage/v1/object/public/email-assets/sb-logo-white.png";
const CHAPTER_LOGO_URL =
  "https://eaxwhqhvotrllvhhdkuk.supabase.co/storage/v1/object/public/email-assets/SLTC%20IES%20White%20Logo@2x.png";
const TAGLINE = "E-WASTE TO INNOVATION";

interface RecipientMember {
  name: string;
  email: string;
}

interface ResendEmailPayload {
  from: string;
  to: string[];
  subject: string;
  html: string;
}

interface TimelineEventRow {
  id: string | number;
  title: string;
  event_date: string;
  event_time?: string;
  phase?: string;
}

// Helper: Get YYYY-MM-DD in Sri Lanka time (UTC+5:30) with an optional day offset
function getSLDateString(offsetDays = 0): string {
  const now = new Date();
  const slTime = new Date(
    now.getTime() + 5.5 * 60 * 60 * 1000 + offsetDays * 24 * 60 * 60 * 1000
  );
  return slTime.toISOString().split("T")[0];
}

function isoToSLDateAndTime(isoStr?: string | null): {
  event_date: string;
  event_time: string;
} {
  if (!isoStr) return { event_date: "", event_time: "" };
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return { event_date: "", event_time: "" };
  const slShifted = new Date(d.getTime() + 5.5 * 60 * 60 * 1000);
  const event_date = slShifted.toISOString().split("T")[0];
  const hhmm = slShifted.toISOString().split("T")[1]?.slice(0, 5) || "";
  return { event_date, event_time: hhmm ? `${hhmm} SLST` : "" };
}

function deduplicateMembers(rows: Array<{ name?: string | null; email?: string | null }>): RecipientMember[] {
  const seen = new Set<string>();
  const list: RecipientMember[] = [];
  for (const row of rows) {
    const email = (row.email || "").trim().toLowerCase();
    if (!email || seen.has(email)) continue;
    seen.add(email);
    list.push({
      name: (row.name || "Competitor").trim(),
      email,
    });
  }
  return list;
}

function buildEmailLayout(
  title: string,
  bodyHtml: string,
  ctaLabel: string,
  ctaUrl: string
) {
  return `
  <!DOCTYPE html>
  <html>
  <body style="margin:0;padding:0;background-color:#09090b;font-family:Arial,Helvetica,sans-serif;color:#f4f4f5;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#09090b;padding:24px 12px;">
      <tr>
        <td align="center">
          <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#111113;border:1px solid #27272a;border-top:4px solid #f59e0b;border-radius:8px;overflow:hidden;">
            <tr>
              <td align="center" style="padding:28px 24px 16px;background-color:#0d0d0f;">
                <img src="${SILICON_PULSE_LOGO_URL}" alt="Silicon Pulse V2.0" style="max-height:56px;width:auto;display:block;margin:0 auto 12px;" />
                <p style="margin:0;font-size:11px;letter-spacing:2.5px;text-transform:uppercase;color:#f59e0b;font-weight:bold;">
                  ${TAGLINE}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px;">
                <h1 style="margin:0 0 16px;font-size:22px;color:#ffffff;line-height:1.3;">${title}</h1>
                ${bodyHtml}
                <table cellpadding="0" cellspacing="0" style="margin:28px 0 8px;">
                  <tr>
                    <td align="center" style="background-color:#f59e0b;border-radius:6px;">
                      <a href="${ctaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;color:#09090b;font-weight:bold;font-size:14px;text-decoration:none;">
                        ${ctaLabel}
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:20px 24px;background-color:#0d0d0f;border-top:1px solid #27272a;">
                <table cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 12px;">
                  <tr>
                    <td align="center" valign="middle" style="padding:0 12px;">
                      <img src="${SB_LOGO_URL}" alt="IEEE Student Branch of SLTC" style="max-height:36px;width:auto;display:block;border:0;" />
                    </td>
                    <td align="center" valign="middle" style="padding:0 12px;border-left:1px solid #27272a;">
                      <img src="${CHAPTER_LOGO_URL}" alt="IEEE IES Student Branch Chapter of SLTC" style="max-height:36px;width:auto;display:block;border:0;" />
                    </td>
                  </tr>
                </table>
                <p style="margin:0;font-size:11px;color:#a1a1aa;line-height:1.5;">
                  &copy; 2027 SILICON PULSE V2.0 &bull; IEEE IES Student Branch Chapter of SLTC
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>`;
}

function getEmailContent(
  type: string,
  memberName: string,
  event: { title: string; date: string; time?: string; handbookUrl?: string }
) {
  switch (type) {
    case "workshop_reminder":
      return {
        subject: `Reminder: ${event.title} is Tomorrow — Silicon Pulse V2.0`,
        title: `See you tomorrow at ${event.title}!`,
        ctaLabel: "Go to Timeline",
        ctaUrl: `${SITE_URL}/#timeline`,
        bodyHtml: `
          <p style="color:#d4d4d8;font-size:14px;line-height:1.6;margin:0 0 16px;">
            Hi <strong>${memberName}</strong>, this is a friendly reminder that our online workshop is scheduled for tomorrow.
          </p>
          <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#18181b;border:1px solid #27272a;border-radius:6px;margin:0 0 20px;">
            <tr><td style="padding:10px 16px;font-size:14px;color:#f4f4f5;border-bottom:1px solid #27272a;"><strong>Date:</strong> ${event.date}</td></tr>
            <tr><td style="padding:10px 16px;font-size:14px;color:#f4f4f5;"><strong>Time:</strong> ${event.time || "Check website timeline"}</td></tr>
          </table>
          <p style="margin:0 0 8px;font-size:13px;color:#f59e0b;font-weight:bold;text-transform:uppercase;letter-spacing:1px;">How to Join the Meeting</p>
          <ol style="color:#d4d4d8;font-size:14px;line-height:1.8;margin:0 0 16px;padding-left:20px;">
            <li>Visit the website: <a href="${SITE_URL}" style="color:#f59e0b;">${SITE_URL}</a></li>
            <li>Go to the <strong>Timeline</strong> section</li>
            <li>Click the <strong>Join Zoom</strong> button in <strong>Phase 2</strong></li>
          </ol>
          <p style="color:#a1a1aa;font-size:13px;line-height:1.5;margin:0;">
            <em>Note: The Zoom joining button will be activated <strong>30 minutes before</strong> the session starts.</em>
          </p>`,
      };

    case "workshop_recording":
      return {
        subject: `Recording Available: ${event.title} — Silicon Pulse V2.0`,
        title: `Workshop Recording is Now Live!`,
        ctaLabel: "Watch Recording on Website",
        ctaUrl: `${SITE_URL}/#timeline`,
        bodyHtml: `
          <p style="color:#d4d4d8;font-size:14px;line-height:1.6;margin:0 0 16px;">
            Hi <strong>${memberName}</strong>,<br /><br />
            The recording for <strong>${event.title}</strong> is now linked on the Silicon Pulse V2.0 website.
            Head over to the site whenever you'd like to rewatch or catch up before the next phase!
          </p>`,
      };

    case "virtual_inspection":
      return {
        subject: `Get Ready: Virtual Inspection Round — Silicon Pulse V2.0`,
        title: `Ready for the Virtual Inspection Round?`,
        ctaLabel: "View Event Website",
        ctaUrl: SITE_URL,
        bodyHtml: `
          <p style="color:#d4d4d8;font-size:14px;line-height:1.6;margin:0 0 16px;">
            Hi <strong>${memberName}</strong>,<br /><br />
            The <strong>Silicon Pulse V2.0 Virtual Inspection Round</strong> (${event.date}) is right around the corner.
            Double-check your setup, coordinate with your team, and be ready to give it your absolute best!
          </p>`,
      };

    case "buildathon_reminder":
      return {
        subject: `2 Days Left: Physical Buildathon — Silicon Pulse V2.0`,
        title: `2 Days Until the Physical Buildathon!`,
        ctaLabel: "Check Details on Website",
        ctaUrl: SITE_URL,
        bodyHtml: `
          <p style="color:#d4d4d8;font-size:14px;line-height:1.6;margin:0 0 16px;">
            Hi <strong>${memberName}</strong>,<br /><br />
            Congratulations on qualifying for the physical round! We're just <strong>2 days away</strong> from the <strong>Silicon Pulse V2.0 Physical Buildathon</strong> (${event.date}${event.time ? `, ${event.time}` : ""})!
            Make sure your team is ready with all required components, university IDs, laptops, and energy. See you there!
          </p>`,
      };

    case "delegate_handbook": {
      const handbookUrl = event.handbookUrl || `${SITE_URL}/#guidelines`;
      return {
        subject: `Official Delegate Handbook Released — Silicon Pulse V2.0`,
        title: `Official Delegate Handbook is Now Live!`,
        ctaLabel: "Download Delegate Handbook",
        ctaUrl: handbookUrl,
        bodyHtml: `
          <p style="color:#d4d4d8;font-size:14px;line-height:1.6;margin:0 0 16px;">
            Hi <strong>${memberName}</strong>,<br /><br />
            The official <strong>Silicon Pulse V2.0 Delegate Handbook</strong> has been published!
            Please review it with your squad for full competition rules, reclaimed e-waste specifications, judging criteria, and round guidelines.
          </p>
          <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#18181b;border:1px solid #27272a;border-radius:6px;margin:0 0 16px;">
            <tr>
              <td style="padding:12px 16px;font-size:13px;color:#d4d4d8;word-break:break-all;">
                <strong style="color:#f59e0b;">Direct Handbook Link:</strong><br />
                <a href="${handbookUrl}" target="_blank" rel="noopener noreferrer" style="color:#f59e0b;text-decoration:underline;">
                  ${handbookUrl}
                </a>
              </td>
            </tr>
          </table>
          <p style="color:#a1a1aa;font-size:13px;line-height:1.5;margin:0;">
            You can also access the handbook anytime under the <strong>Guidelines</strong> section on <a href="${SITE_URL}/#guidelines" style="color:#f59e0b;">${SITE_URL}</a>.
          </p>`,
      };
    }

    default:
      throw new Error(`Unknown email type: ${type}`);
  }
}

async function dispatchResendEmails(
  payloads: ResendEmailPayload[]
): Promise<number> {
  if (payloads.length === 0) return 0;

  let sentCount = 0;
  const CHUNK_SIZE = 100;

  for (let offset = 0; offset < payloads.length; offset += CHUNK_SIZE) {
    const chunk = payloads.slice(offset, offset + CHUNK_SIZE);
    const batchRes = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify(chunk),
    });

    if (batchRes.ok) {
      sentCount += chunk.length;
    } else {
      for (const single of chunk) {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${RESEND_API_KEY}`,
          },
          body: JSON.stringify(single),
        });
        if (res.ok) sentCount += 1;
        await new Promise((r) => setTimeout(r, 200));
      }
    }

    if (offset + CHUNK_SIZE < payloads.length) {
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  return sentCount;
}

Deno.serve(async (req: Request) => {
  try {
    if (!RESEND_API_KEY) throw new Error("Missing RESEND_API_KEY secret");
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Optional Database Webhook payload detection (if a Supabase Database Webhook on
    // `public.site_settings` UPDATE is also pointed at this Edge Function)
    const webhookBody =
      req.method === "POST"
        ? await req.json().catch(() => null)
        : null;
    const isSiteSettingsWebhook =
      webhookBody &&
      typeof webhookBody === "object" &&
      webhookBody.table === "site_settings";

    if (isSiteSettingsWebhook) {
      const rec = webhookBody.record;
      if (
        !rec ||
        rec.key !== "delegate_handbook_url" ||
        (rec.value || "").trim() === (rec.last_notified_value || "").trim()
      ) {
        return new Response(
          JSON.stringify({ success: true, dispatched: [], skipped: true }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
    }

    const dispatched: string[] = [];

    // 1. Fetch all registered members (used for general reminders & Delegate Handbook email)
    const { data: allMemberRows, error: membersError } = await supabase
      .from("team_members")
      .select("name, email");

    if (membersError) throw membersError;
    const allMembers = deduplicateMembers(allMemberRows || []);

    // 2. Automatic Delegate Handbook Notification (`public.site_settings`)
    // Compares `value` against `last_notified_value` on `key = 'delegate_handbook_url'`
    // and updates `last_notified_value` after sending so duplicates are never sent.
    const { data: handbookSetting, error: settingError } = await supabase
      .from("site_settings")
      .select("key, value, last_notified_value")
      .eq("key", "delegate_handbook_url")
      .maybeSingle();

    if (!settingError && handbookSetting) {
      const currentHandbookUrl = (handbookSetting.value || "").trim();
      const lastNotifiedUrl = (handbookSetting.last_notified_value || "").trim();

      if (
        currentHandbookUrl &&
        /^https?:\/\//i.test(currentHandbookUrl) &&
        currentHandbookUrl !== lastNotifiedUrl &&
        allMembers.length > 0
      ) {
        const handbookPayloads: ResendEmailPayload[] = allMembers.map((m) => {
          const content = getEmailContent("delegate_handbook", m.name, {
            title: "Official Delegate Handbook",
            date: "",
            handbookUrl: currentHandbookUrl,
          });
          return {
            from: FROM_EMAIL,
            to: [m.email],
            subject: content.subject,
            html: buildEmailLayout(
              content.title,
              content.bodyHtml,
              content.ctaLabel,
              content.ctaUrl
            ),
          };
        });

        const sentCount = await dispatchResendEmails(handbookPayloads);
        if (sentCount > 0) {
          await supabase
            .from("site_settings")
            .update({ last_notified_value: currentHandbookUrl })
            .eq("key", "delegate_handbook_url");

          dispatched.push(
            `Delegate Handbook (delegate_handbook -> ${sentCount} members)`
          );
        }
      }
    }

    // If invoked specifically by a `site_settings` UPDATE webhook, return immediately after handbook check
    if (isSiteSettingsWebhook) {
      return new Response(JSON.stringify({ success: true, dispatched }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // 3. Automatic Timeline Event Reminders
    const yesterday = getSLDateString(-1);
    const tomorrow = getSLDateString(1);
    const inTwoDays = getSLDateString(2);

    let events: TimelineEventRow[] = [];
    const { data: timelineData, error: timelineError } = await supabase
      .from("timeline")
      .select("id, title, event_date, event_time, phase");

    if (!timelineError && timelineData) {
      events = timelineData as TimelineEventRow[];
    } else {
      // Seamless fallback to `public.milestones` if `timeline` table is named `milestones`
      const { data: milestonesData, error: milestonesError } = await supabase
        .from("milestones")
        .select("id, title, start_time, code");
      if (milestonesError) throw timelineError || milestonesError;
      events = (milestonesData || []).map((ms) => {
        const { event_date, event_time } = isoToSLDateAndTime(ms.start_time);
        return {
          id: ms.id,
          title: ms.title,
          event_date,
          event_time,
          phase: ms.code,
        };
      });
    }

    // Lazy-loaded qualified members list (strictly teams with `visual_inspection_status = 'qualified'`)
    let qualifiedMembersCache: RecipientMember[] | null = null;

    for (const ev of events) {
      const titleLower = (ev.title || "").toLowerCase();
      let emailType: string | null = null;

      if (titleLower.includes("workshop")) {
        if (ev.event_date === tomorrow) emailType = "workshop_reminder";
        else if (ev.event_date === yesterday) emailType = "workshop_recording";
      } else if (
        (titleLower.includes("inspection") ||
          titleLower.includes("qualification")) &&
        ev.event_date === tomorrow
      ) {
        emailType = "virtual_inspection";
      } else if (
        (titleLower.includes("buildathon") ||
          titleLower.includes("physical")) &&
        ev.event_date === inTwoDays
      ) {
        emailType = "buildathon_reminder";
      }

      if (!emailType) continue;

      // Skip if this timeline event's email was already sent
      const { data: alreadySent } = await supabase
        .from("email_dispatch_log")
        .select("id")
        .eq("timeline_id", String(ev.id))
        .eq("email_type", emailType)
        .maybeSingle();

      if (alreadySent) continue;

      // Scope Physical Round (`buildathon_reminder`) strictly to members whose parent team
      // in `public.teams` (`team_members.team_id = teams.id`) has `visual_inspection_status = 'qualified'`
      let targetRecipients: RecipientMember[] = allMembers;

      if (emailType === "buildathon_reminder") {
        if (qualifiedMembersCache === null) {
          const { data: qualifiedRows, error: qualifiedError } = await supabase
            .from("team_members")
            .select(
              "name, email, team_id, teams!inner(id, visual_inspection_status)"
            )
            .eq("teams.visual_inspection_status", "qualified");

          if (qualifiedError) throw qualifiedError;
          qualifiedMembersCache = deduplicateMembers(qualifiedRows || []);
        }
        targetRecipients = qualifiedMembersCache;
      }

      if (targetRecipients.length === 0) continue;

      const eventPayloads: ResendEmailPayload[] = targetRecipients.map((m) => {
        const content = getEmailContent(emailType!, m.name, {
          title: ev.title,
          date: ev.event_date,
          time: ev.event_time,
        });
        return {
          from: FROM_EMAIL,
          to: [m.email],
          subject: content.subject,
          html: buildEmailLayout(
            content.title,
            content.bodyHtml,
            content.ctaLabel,
            content.ctaUrl
          ),
        };
      });

      const sentCount = await dispatchResendEmails(eventPayloads);
      if (sentCount > 0) {
        await supabase.from("email_dispatch_log").insert({
          timeline_id: String(ev.id),
          email_type: emailType,
        });

        dispatched.push(`${ev.title} (${emailType} -> ${sentCount} members)`);
      }
    }

    return new Response(JSON.stringify({ success: true, dispatched }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
