// SEMLY Support / Issue Report Edge Function
// Delivers user feedback & bug reports securely via Resend.
// Never exposes RESEND_API_KEY or SUPPORT_TO_EMAIL to the browser.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const VALID_CATEGORIES = new Set([
  'Bug',
  'UI / Design feedback',
  'Feature request',
  'General feedback',
  'Other',
]);

// Simple per-instance rate limiter: max 5 reports per 10 minutes per client IP
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const prev = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX) {
    rateBuckets.set(key, prev);
    return true;
  }
  prev.push(now);
  rateBuckets.set(key, prev);
  return false;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const clientIp =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (isRateLimited(clientIp)) {
    return new Response(
      JSON.stringify({ error: 'Too many reports submitted recently. Please try again later.' }),
      {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const body = (await req.json()) as {
      category?: unknown;
      subject?: unknown;
      description?: unknown;
      contactEmail?: unknown;
      platform?: unknown;
    };

    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const contactEmail = typeof body.contactEmail === 'string' ? body.contactEmail.trim() : '';
    const platform = typeof body.platform === 'string' ? body.platform.trim().slice(0, 120) : 'web';

    if (!VALID_CATEGORIES.has(category)) {
      return new Response(JSON.stringify({ error: 'Invalid issue category.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (subject.length < 3 || subject.length > 150) {
      return new Response(
        JSON.stringify({ error: 'Subject must be between 3 and 150 characters.' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    if (description.length < 10 || description.length > 3000) {
      return new Response(
        JSON.stringify({ error: 'Description must be between 10 and 3000 characters.' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      return new Response(JSON.stringify({ error: 'Please provide a valid contact email.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const resendKey = Deno.env.get('RESEND_API_KEY')?.trim();
    const toEmail = Deno.env.get('SUPPORT_TO_EMAIL')?.trim();
    const fromEmail =
      Deno.env.get('SUPPORT_FROM_EMAIL')?.trim() || 'SEMLY Support <onboarding@resend.dev>';

    if (!resendKey || !toEmail) {
      return new Response(
        JSON.stringify({
          error:
            'Support email delivery is not configured yet (missing RESEND_API_KEY or SUPPORT_TO_EMAIL secret).',
          code: 'SUPPORT_NOT_CONFIGURED',
        }),
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const submittedAt = new Date().toISOString();
    const textBody = [
      `Category: ${category}`,
      `Subject: ${subject}`,
      `From: ${contactEmail || 'Anonymous (not provided)'}`,
      `Platform: ${platform}`,
      `Submitted: ${submittedAt}`,
      '',
      description,
    ].join('\n');

    const htmlBody = `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#F6F4EE;padding:24px;color:#292B24;">
        <div style="max-width:560px;margin:0 auto;background:#FFFEFA;border:1px solid #E7E4D9;border-radius:12px;padding:24px;">
          <h2 style="margin:0 0 12px;font-size:18px;">SEMLY Support Report</h2>
          <p style="margin:4px 0;font-size:13px;"><strong>Category:</strong> ${escapeHtml(category)}</p>
          <p style="margin:4px 0;font-size:13px;"><strong>Subject:</strong> ${escapeHtml(subject)}</p>
          <p style="margin:4px 0;font-size:13px;"><strong>User Email:</strong> ${escapeHtml(contactEmail || 'Not provided')}</p>
          <p style="margin:4px 0;font-size:13px;"><strong>Platform:</strong> ${escapeHtml(platform)}</p>
          <p style="margin:4px 0 16px;font-size:13px;"><strong>Submitted:</strong> ${escapeHtml(submittedAt)}</p>
          <div style="border-top:1px solid #E7E4D9;padding-top:14px;white-space:pre-wrap;font-size:14px;line-height:1.5;">${escapeHtml(description)}</div>
        </div>
      </div>
    `;

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        ...(contactEmail ? { reply_to: contactEmail } : {}),
        subject: `[SEMLY · ${category}] ${subject}`,
        text: textBody,
        html: htmlBody,
      }),
    });

    if (!resendRes.ok) {
      const errText = await resendRes.text();
      return new Response(
        JSON.stringify({
          error: `Email delivery failed (${resendRes.status}): ${errText.slice(0, 200)}`,
        }),
        {
          status: 502,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected server error.' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
