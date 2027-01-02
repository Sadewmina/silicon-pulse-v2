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

interface MilestoneRow {
  id: number | string;
  code?: string | null;
  title: string;
  start_time?: string | null;
  end_time?: string | null;
  platform_or_location?: string | null;
  is_physical?: boolean | null;
  is_registration?: boolean | null;
  status_override?: string | null;
  zoom_link?: string | null;
  recording_link?: string | null;
}

const SL_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Colombo",
  month: "short",
  day: "2-digit",
  year: "numeric",
});

const SL_TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Colombo",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function escapeHtml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isValidHttpUrl(raw?: string | null): boolean {
  const trimmed = (raw || "").trim();
  return trimmed.length > 0 && /^https?:\/\//i.test(trimmed);
}

function formatMilestoneSLDateTime(
  startIso?: string | null,
  endIso?: string | null
): { dateLabel: string; timeLabel: string } {
  if (!startIso) return { dateLabel: "Check website timeline", timeLabel: "Check website timeline" };
  const s = new Date(startIso);
  if (Number.isNaN(s.getTime())) {
    return { dateLabel: "Check website timeline", timeLabel: "Check website timeline" };
  }

  const startDate = SL_DATE_FORMATTER.format(s);
  const startTime = SL_TIME_FORMATTER.format(s);

  if (endIso) {
    const e = new Date(endIso);
    if (!Number.isNaN(e.getTime()) && e.getTime() > s.getTime()) {
      const endDate = SL_DATE_FORMATTER.format(e);
      const endTime = SL_TIME_FORMATTER.format(e);
      // Only show range if same-day or < 36h event (prevents accidental month-long span typos)
      const spanHours = (e.getTime() - s.getTime()) / (1000 * 60 * 60);
      if (spanHours <= 36) {
        const dateLabel = endDate === startDate ? startDate : `${startDate} – ${endDate}`;
        const timeLabel =
          endTime === startTime
            ? `${startTime} SLST`
            : `${startTime} – ${endTime} SLST`;
        return { dateLabel, timeLabel };
      }
    }
  }

  return { dateLabel: startDate, timeLabel: `${startTime} SLST` };
}

function deduplicateMembers(
  rows: Array<{ name?: string | null; email?: string | null }>
): RecipientMember[] {
  const seen = new Set<string>();
  const list: RecipientMember[] = [];
  for (const row of rows) {
    const email = (row.email || "").trim().toLowerCase();
    if (!email || seen.has(email)) continue;
    seen.add(email);
    list.push({
      name: (row.name || "Delegate").trim(),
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
  type:
    | "workshop_reminder"
    | "virtual_inspection"
    | "buildathon_reminder"
    | "workshop_recording"
    | "delegate_handbook",
  memberName: string,
  event: {
    title: string;
    phaseCode?: string;
    dateLabel: string;
    timeLabel: string;
    platformOrLocation?: string;
    recordingUrl?: string;
    handbookUrl?: string;
  }
) {
  const safeName = escapeHtml(memberName);
  const safeTitle = escapeHtml(event.title);
  const safeDate = escapeHtml(event.dateLabel);
  const safeTime = escapeHtml(event.timeLabel);
  const safePhase = escapeHtml(event.phaseCode || "Timeline");
  const safeVenue = escapeHtml(
    event.platformOrLocation || "Sri Lanka Technology Campus (SLTC)"
  );

  switch (type) {
    // 1. 24-Hour Reminder for Online Workshop 1 & Online Workshop 2 (All Delegates)
    case "workshop_reminder":
      return {
        subject: `Reminder: ${event.title} is Tomorrow — Silicon Pulse V2.0`,
        title: `${safeTitle} Takes Place Tomorrow!`,
        ctaLabel: "Go to Event Timeline",
        ctaUrl: `${SITE_URL}/#timeline`,
        bodyHtml: `
          <p style="color:#d4d4d8;font-size:14px;line-height:1.6;margin:0 0 16px;">
            Hi <strong>${safeName}</strong>,<br /><br />
            This is a 24-hour reminder that <strong>${safeTitle}</strong> will be held tomorrow. Please coordinate with your squad and be ready to attend live.
          </p>
          <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#18181b;border:1px solid #27272a;border-radius:6px;margin:0 0 20px;">
            <tr><td style="padding:10px 16px;font-size:14px;color:#f4f4f5;border-bottom:1px solid #27272a;"><strong style="color:#f59e0b;">Session:</strong> ${safeTitle} (Phase ${safePhase})</td></tr>
            <tr><td style="padding:10px 16px;font-size:14px;color:#f4f4f5;border-bottom:1px solid #27272a;"><strong style="color:#f59e0b;">Date:</strong> ${safeDate}</td></tr>
            <tr><td style="padding:10px 16px;font-size:14px;color:#f4f4f5;"><strong style="color:#f59e0b;">Time:</strong> ${safeTime}</td></tr>
          </table>
          <p style="margin:0 0 8px;font-size:13px;color:#f59e0b;font-weight:bold;text-transform:uppercase;letter-spacing:1px;">How to Join via Zoom</p>
          <ol style="color:#d4d4d8;font-size:14px;line-height:1.8;margin:0 0 16px;padding-left:20px;">
            <li>Visit <a href="${SITE_URL}/#timeline" style="color:#f59e0b;">${SITE_URL}</a> and open the <strong>Timeline</strong> section.</li>
            <li>Locate <strong>Phase ${safePhase} — ${safeTitle}</strong>.</li>
            <li>Click the <strong>JOIN ZOOM</strong> button to enter the session.</li>
          </ol>
          <p style="color:#a1a1aa;font-size:13px;line-height:1.5;margin:0;">
            <em>Note: The <strong>JOIN ZOOM</strong> button remains locked and activates automatically <strong>30 minutes before</strong> the session starts.</em>
          </p>`,
      };

    // 2. 24-Hour Reminder for Virtual Qualification / Inspection Round (All Delegates)
    case "virtual_inspection":
      return {
        subject: `Reminder: ${event.title} is Tomorrow — Silicon Pulse V2.0`,
        title: `24 Hours Until ${safeTitle}!`,
        ctaLabel: "Go to Event Timeline",
        ctaUrl: `${SITE_URL}/#timeline`,
        bodyHtml: `
          <p style="color:#d4d4d8;font-size:14px;line-height:1.6;margin:0 0 16px;">
            Hi <strong>${safeName}</strong>,<br /><br />
            This is your 24-hour reminder that the <strong>${safeTitle}</strong> takes place tomorrow. Ensure your schematics, Bill of Salvaged Materials (BoSM), and donor e-waste boards are ready for review!
          </p>
          <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#18181b;border:1px solid #27272a;border-radius:6px;margin:0 0 20px;">
            <tr><td style="padding:10px 16px;font-size:14px;color:#f4f4f5;border-bottom:1px solid #27272a;"><strong style="color:#f59e0b;">Round:</strong> ${safeTitle} (Phase ${safePhase})</td></tr>
            <tr><td style="padding:10px 16px;font-size:14px;color:#f4f4f5;border-bottom:1px solid #27272a;"><strong style="color:#f59e0b;">Date:</strong> ${safeDate}</td></tr>
            <tr><td style="padding:10px 16px;font-size:14px;color:#f4f4f5;"><strong style="color:#f59e0b;">Time:</strong> ${safeTime}</td></tr>
          </table>
          <p style="color:#a1a1aa;font-size:13px;line-height:1.5;margin:0;">
            <em>How to join: Visit the <strong>Timeline</strong> section on <a href="${SITE_URL}/#timeline" style="color:#f59e0b;">${SITE_URL}</a>. The <strong>JOIN ZOOM</strong> button in <strong>Phase ${safePhase}</strong> activates automatically <strong>30 minutes before</strong> the session begins.</em>
          </p>`,
      };

    // 3. 48-Hour Physical Competition Reminder (Strictly Qualified Teams Only)
    case "buildathon_reminder":
      return {
        subject: `48 Hours Left: ${event.title} — Silicon Pulse V2.0`,
        title: `48 Hours Until the Physical Buildathon!`,
        ctaLabel: "Check Finale Details on Website",
        ctaUrl: `${SITE_URL}/#timeline`,
        bodyHtml: `
          <p style="color:#d4d4d8;font-size:14px;line-height:1.6;margin:0 0 16px;">
            Hi <strong>${safeName}</strong>,<br /><br />
            Congratulations on qualifying for the physical round of <strong>Silicon Pulse V2.0</strong>! We are now <strong>48 hours away</strong> from <strong>${safeTitle}</strong>.
          </p>
          <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#18181b;border:1px solid #27272a;border-radius:6px;margin:0 0 18px;">
            <tr><td style="padding:10px 16px;font-size:14px;color:#f4f4f5;border-bottom:1px solid #27272a;"><strong style="color:#f59e0b;">Date:</strong> ${safeDate}</td></tr>
            <tr><td style="padding:10px 16px;font-size:14px;color:#f4f4f5;border-bottom:1px solid #27272a;"><strong style="color:#f59e0b;">Time:</strong> ${safeTime}</td></tr>
            <tr><td style="padding:10px 16px;font-size:14px;color:#f4f4f5;"><strong style="color:#f59e0b;">Location:</strong> ${safeVenue}</td></tr>
          </table>
          <p style="color:#d4d4d8;font-size:14px;line-height:1.6;margin:0;">
            Make sure your squad arrives on time with valid university IDs, laptops, required tools, and documented e-waste donor boards. See you on campus!
          </p>`,
      };

    // 4. Zoom Recording Available on Site (2 Online Workshops — After 24 Hrs + Recording Link Added)
    case "workshop_recording":
      return {
        subject: `Zoom Recording Available: ${event.title} — Silicon Pulse V2.0`,
        title: `${safeTitle} Zoom Recording is Available on Site!`,
        ctaLabel: "View Zoom Recording on Website",
        ctaUrl: `${SITE_URL}/#timeline`,
        bodyHtml: `
          <p style="color:#d4d4d8;font-size:14px;line-height:1.6;margin:0 0 16px;">
            Hi <strong>${safeName}</strong>,<br /><br />
            The Zoom session recording for <strong>${safeTitle}</strong> is now available on the official <strong>Silicon Pulse V2.0</strong> website!
            Visit the <strong>Timeline</strong> section and click <strong>VIEW ZOOM RECORDING</strong> under <strong>Phase ${safePhase}</strong> whenever you would like to watch or review the session.
          </p>`,
      };

    // 5. Delegate Handbook Available on Site (All Registered Delegates)
    case "delegate_handbook": {
      const safeHandbookUrl = escapeHtml(
        event.handbookUrl || `${SITE_URL}/#guidelines`
      );
      return {
        subject: `Delegate Handbook Available Now — Silicon Pulse V2.0`,
        title: `Official Delegate Handbook is Available to Download!`,
        ctaLabel: "Download Delegate Handbook",
        ctaUrl: safeHandbookUrl,
        bodyHtml: `
          <p style="color:#d4d4d8;font-size:14px;line-height:1.6;margin:0 0 16px;">
            Hi <strong>${safeName}</strong>,<br /><br />
            The official <strong>Silicon Pulse V2.0 Delegate Handbook</strong> is now available on the website and ready for you to download!
            Review it carefully with your squad for full competition specifications, reclaimed e-waste component rules, judging criteria, and round guidelines.
          </p>
          <p style="color:#a1a1aa;font-size:13px;line-height:1.5;margin:0;">
            You can download it directly via the button above or anytime under the <strong>Competition Guidelines</strong> section at <a href="${SITE_URL}/#guidelines" style="color:#f59e0b;">${SITE_URL}/#guidelines</a>.
          </p>`,
      };
    }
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
    const nowMs = Date.now();

    // Optional Database Webhook payload detection (if a Supabase Database Webhook on
    // `public.site_settings` UPDATE is also attached for instant handbook dispatch)
    const webhookBody =
      req.method === "POST" ? await req.json().catch(() => null) : null;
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

    // 1. Load all registered delegates from `public.team_members`
    const { data: allMemberRows, error: membersError } = await supabase
      .from("team_members")
      .select("name, email");

    if (membersError) throw membersError;
    const allMembers = deduplicateMembers(allMemberRows || []);

    // 2. Automatic Delegate Handbook Available Email (`public.site_settings`)
    const { data: handbookSetting, error: settingError } = await supabase
      .from("site_settings")
      .select("key, value, last_notified_value")
      .eq("key", "delegate_handbook_url")
      .maybeSingle();

    if (!settingError && handbookSetting) {
      const currentHandbookUrl = (handbookSetting.value || "").trim();
      const lastNotifiedUrl = (
        handbookSetting.last_notified_value || ""
      ).trim();

      if (
        isValidHttpUrl(currentHandbookUrl) &&
        currentHandbookUrl !== lastNotifiedUrl &&
        allMembers.length > 0
      ) {
        const handbookPayloads: ResendEmailPayload[] = allMembers.map((m) => {
          const content = getEmailContent("delegate_handbook", m.name, {
            title: "Official Delegate Handbook",
            dateLabel: "",
            timeLabel: "",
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
            `Delegate Handbook (delegate_handbook -> ${sentCount} delegates)`
          );
        }
      }
    }

    if (isSiteSettingsWebhook) {
      return new Response(JSON.stringify({ success: true, dispatched }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // 3. Load live milestones directly from `public.milestones`
    const { data: milestoneRows, error: milestonesError } = await supabase
      .from("milestones")
      .select(
        "id, code, title, start_time, end_time, platform_or_location, is_physical, is_registration, status_override, zoom_link, recording_link"
      )
      .order("id", { ascending: true });

    if (milestonesError) throw milestonesError;
    const milestones = (milestoneRows || []) as MilestoneRow[];

    // Locate Virtual Qualification/Inspection Round so Physical Round reminder
    // confirms it runs after the virtual inspection round
    const virtualMilestone = milestones.find((m) => {
      const t = (m.title || "").toLowerCase();
      return (
        !m.is_registration &&
        !m.is_physical &&
        (t.includes("qualification") ||
          t.includes("inspection") ||
          t.includes("virtual"))
      );
    });

    let qualifiedMembersCache: RecipientMember[] | null = null;

    for (const ms of milestones) {
      if (ms.is_registration) continue;

      const startMs = ms.start_time ? Date.parse(ms.start_time) : NaN;
      if (Number.isNaN(startMs)) continue;

      const titleLower = (ms.title || "").toLowerCase();
      const isOnlineWorkshop = !ms.is_physical && titleLower.includes("workshop");
      const isVirtualInspection =
        !ms.is_physical &&
        !isOnlineWorkshop &&
        (titleLower.includes("qualification") ||
          titleLower.includes("inspection") ||
          titleLower.includes("virtual"));
      const isPhysicalCompetition = Boolean(ms.is_physical);

      const hoursUntilStart = (startMs - nowMs) / (1000 * 60 * 60);
      const hoursSinceStart = (nowMs - startMs) / (1000 * 60 * 60);

      const candidateJobs: Array<{
        emailType:
          | "workshop_reminder"
          | "virtual_inspection"
          | "buildathon_reminder"
          | "workshop_recording";
        qualifiedOnly: boolean;
      }> = [];

      // A. 24 hours before Online Workshop 1 & Online Workshop 2 -> All Delegates
      if (isOnlineWorkshop && hoursUntilStart > 0 && hoursUntilStart <= 24.5) {
        candidateJobs.push({
          emailType: "workshop_reminder",
          qualifiedOnly: false,
        });
      }

      // B. 24 hours after Online Workshop 1 & 2 AND recording_link added in Supabase -> All Delegates
      if (
        isOnlineWorkshop &&
        hoursSinceStart >= 24 &&
        isValidHttpUrl(ms.recording_link)
      ) {
        candidateJobs.push({
          emailType: "workshop_recording",
          qualifiedOnly: false,
        });
      }

      // C. 24 hours before Virtual Qualification / Inspection Round -> All Delegates
      if (
        isVirtualInspection &&
        hoursUntilStart > 0 &&
        hoursUntilStart <= 24.5
      ) {
        candidateJobs.push({
          emailType: "virtual_inspection",
          qualifiedOnly: false,
        });
      }

      // D. 48 hours before Physical Competition (after Virtual Inspection Round) -> Qualified Teams Only
      if (isPhysicalCompetition && hoursUntilStart > 0 && hoursUntilStart <= 48.5) {
        const virtualStartMs = virtualMilestone?.start_time
          ? Date.parse(virtualMilestone.start_time)
          : NaN;
        const isAfterVirtualRound =
          !virtualMilestone ||
          Number.isNaN(virtualStartMs) ||
          nowMs >= virtualStartMs ||
          (virtualMilestone.status_override || "").toUpperCase() === "COMPLETED";

        if (isAfterVirtualRound) {
          candidateJobs.push({
            emailType: "buildathon_reminder",
            qualifiedOnly: true,
          });
        }
      }

      for (const job of candidateJobs) {
        const { data: alreadySent } = await supabase
          .from("email_dispatch_log")
          .select("id")
          .eq("timeline_id", String(ms.id))
          .eq("email_type", job.emailType)
          .maybeSingle();

        if (alreadySent) continue;

        let recipients: RecipientMember[] = allMembers;

        if (job.qualifiedOnly) {
          if (qualifiedMembersCache === null) {
            const { data: qualifiedRows, error: qualifiedError } =
              await supabase
                .from("team_members")
                .select(
                  "name, email, team_id, teams!inner(id, visual_inspection_status)"
                )
                .eq("teams.visual_inspection_status", "qualified");

            if (qualifiedError) throw qualifiedError;
            qualifiedMembersCache = deduplicateMembers(qualifiedRows || []);
          }
          recipients = qualifiedMembersCache;
        }

        if (recipients.length === 0) continue;

        const { dateLabel, timeLabel } = formatMilestoneSLDateTime(
          ms.start_time,
          ms.end_time
        );
        const phaseCode =
          (ms.code || "").trim() || String(ms.id).padStart(2, "0");

        const payloads: ResendEmailPayload[] = recipients.map((member) => {
          const content = getEmailContent(job.emailType, member.name, {
            title: ms.title,
            phaseCode,
            dateLabel,
            timeLabel,
            platformOrLocation: ms.platform_or_location || undefined,
            recordingUrl: (ms.recording_link || "").trim() || undefined,
          });
          return {
            from: FROM_EMAIL,
            to: [member.email],
            subject: content.subject,
            html: buildEmailLayout(
              content.title,
              content.bodyHtml,
              content.ctaLabel,
              content.ctaUrl
            ),
          };
        });

        const sentCount = await dispatchResendEmails(payloads);
        if (sentCount > 0) {
          await supabase.from("email_dispatch_log").insert({
            timeline_id: String(ms.id),
            email_type: job.emailType,
          });

          dispatched.push(
            `${ms.title} (${job.emailType} -> ${sentCount} delegates)`
          );
        }
      }
    }

    return new Response(JSON.stringify({ success: true, dispatched }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("send-event-email error:", err);
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
