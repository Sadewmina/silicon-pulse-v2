import "@supabase/functions-js/edge-runtime.d.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const FROM_EMAIL = "Silicon Pulse V2.0 <noreply@siliconpulse.online>";

const SITE_URL = "https://siliconpulse.online";
const SILICON_PULSE_LOGO_URL = "https://eaxwhqhvotrllvhhdkuk.supabase.co/storage/v1/object/public/email-assets/1SP%20Logo%2001%20Orange.png";
const SB_LOGO_URL = "https://eaxwhqhvotrllvhhdkuk.supabase.co/storage/v1/object/public/email-assets/sb-logo-white.png";
const CHAPTER_LOGO_URL = "https://eaxwhqhvotrllvhhdkuk.supabase.co/storage/v1/object/public/email-assets/SLTC%20IES%20White%20Logo@2x.png";
const TAGLINE = "E-WASTE TO INNOVATION";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Member {
  name: string;
  email: string;
  role: string;
}

function buildEmailLayout(title: string, bodyHtml: string, ctaLabel: string, ctaUrl: string) {
  return `
  <!DOCTYPE html>
  <html>
  <body style="margin:0;padding:0;background-color:#09090b;font-family:Arial,Helvetica,sans-serif;color:#f4f4f5;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#09090b;padding:24px 12px;">
      <tr>
        <td align="center">
          <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#111113;border:1px solid #27272a;border-top:4px solid #f59e0b;border-radius:8px;overflow:hidden;">
            <!-- Header -->
            <tr>
              <td align="center" style="padding:28px 24px 16px;background-color:#0d0d0f;">
                <img src="${SILICON_PULSE_LOGO_URL}" alt="Silicon Pulse V2.0" style="max-height:56px;width:auto;display:block;margin:0 auto 12px;" />
                <p style="margin:0;font-size:11px;letter-spacing:2.5px;text-transform:uppercase;color:#f59e0b;font-weight:bold;">
                  ${TAGLINE}
                </p>
              </td>
            </tr>
            <!-- Title & Body -->
            <tr>
              <td style="padding:28px 32px;">
                <h1 style="margin:0 0 16px;font-size:22px;color:#ffffff;line-height:1.3;">${title}</h1>
                ${bodyHtml}
                <table cellpadding="0" cellspacing="0" style="margin:28px 0 8px;">
                  <tr>
                    <td align="center" style="background-color:#f59e0b;border-radius:6px;">
                      <a href="${ctaUrl}" style="display:inline-block;padding:12px 24px;color:#09090b;font-weight:bold;font-size:14px;text-decoration:none;">
                        ${ctaLabel}
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <!-- Footer -->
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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (!RESEND_API_KEY) throw new Error("Missing RESEND_API_KEY secret");

    const { teamName, university, members } = await req.json() as {
      teamName: string;
      university: string;
      members: Member[];
    };

    if (!teamName || !Array.isArray(members) || members.length === 0) {
      return new Response(JSON.stringify({ error: "Invalid payload" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rosterRows = members
      .map((m) => {
        const roleLabel = m.role === "leader" ? "Team Leader" : "Team Member";
        return `
          <tr>
            <td style="padding:10px 12px;border-bottom:1px solid #27272a;color:#f4f4f5;font-size:14px;">${m.name}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #27272a;color:#f59e0b;font-size:13px;font-weight:bold;">${roleLabel}</td>
          </tr>`;
      })
      .join("");

    const results = await Promise.all(
      members.map(async (member) => {
        const bodyHtml = `
          <p style="color:#d4d4d8;font-size:14px;line-height:1.6;margin:0 0 18px;">
            Hi <strong>${member.name}</strong>,<br /><br />
            Your team is officially registered for <strong>Silicon Pulse V2.0</strong>! Below are your team details:
          </p>
          <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#18181b;border:1px solid #27272a;border-radius:6px;margin:0 0 18px;">
            <tr>
              <td style="padding:12px 16px;font-size:13px;color:#a1a1aa;border-bottom:1px solid #27272a;">
                <strong style="color:#f4f4f5;">Team Name:</strong> ${teamName}
              </td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:13px;color:#a1a1aa;border-bottom:1px solid #27272a;">
                <strong style="color:#f4f4f5;">University:</strong> ${university}
              </td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:13px;color:#a1a1aa;">
                <strong style="color:#f4f4f5;">Total Members:</strong> ${members.length}
              </td>
            </tr>
          </table>
          <p style="margin:0 0 8px;font-size:13px;color:#a1a1aa;text-transform:uppercase;letter-spacing:1px;">Team Roster</p>
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #27272a;border-radius:6px;overflow:hidden;margin:0 0 20px;">
            <tr style="background-color:#18181b;">
              <th align="left" style="padding:10px 12px;font-size:12px;color:#a1a1aa;border-bottom:1px solid #27272a;">Name</th>
              <th align="left" style="padding:10px 12px;font-size:12px;color:#a1a1aa;border-bottom:1px solid #27272a;">Role</th>
            </tr>
            ${rosterRows}
          </table>
          <p style="color:#d4d4d8;font-size:14px;line-height:1.6;margin:0;">
            Stay updated with schedules, guidelines, and announcements by getting in touch through the official Silicon Pulse V2.0 website.
          </p>
        `;

        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${RESEND_API_KEY}`,
          },
          body: JSON.stringify({
            from: FROM_EMAIL,
            to: [member.email],
            subject: `Registration Confirmed — Silicon Pulse V2.0 (${teamName})`,
            html: buildEmailLayout(
              `Welcome aboard, ${teamName}!`,
              bodyHtml,
              "Visit Silicon Pulse Website",
              SITE_URL
            ),
          }),
        });

        const data = await res.json().catch(() => null);
        if (!res.ok) console.error(`Failed for ${member.email}:`, res.status, data);
        return { email: member.email, ok: res.ok, status: res.status };
      })
    );

    return new Response(JSON.stringify({ success: true, results }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});