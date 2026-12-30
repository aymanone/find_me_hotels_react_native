import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const LINK_DAYS = 3
const BASE_URL = 'https://alghorfa.net'
const GRAPH_VERSION = 'v21.0'
const WA_TEMPLATE = 'updated_offer'
// Offer columns the company edits. Changes to any other column (viewed, etc.) send nothing.
// CHECK these names against your offers table.
const OFFER_FIELDS = ['hotels', 'num_of_hotels', 'min_cost', 'max_cost', 'min_rating', 'max_rating']
const enc = new TextEncoder()

const b64u = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

// Escape anything that ends up inside the HTML
const esc = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')

// Constant-time comparison for the webhook secret
const safeEqual = (a: string, b: string) => {
  const x = enc.encode(a), y = enc.encode(b)
  if (x.length !== y.length) return false
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}

const signToken = async (p: { o: string; u: string; e: number }) => {
  const secret = Deno.env.get('OFFER_LINK_SECRET')
  if (!secret || secret.length < 32) throw new Error('OFFER_LINK_SECRET missing or too short')
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  )
  const body = b64u(enc.encode(JSON.stringify(p)))
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body))
  return `${body}.${b64u(sig)}`
}

const sendEmail = async (
  to: string,
  subject: string,
  link: string,
  textAr: string,
  textEn: string,
) => {
  const button = (label: string) => `
    <p style="text-align:center;margin-top:20px;">
      <a href="${esc(link)}" style="background-color:#1a73e8;color:#ffffff;padding:12px 28px;text-decoration:none;border-radius:6px;font-weight:bold;display:inline-block;">${label}</a>
    </p>`

  const htmlContent = `
  <div lang="ar" dir="rtl" style="font-family:Arial,sans-serif;text-align:right;margin-bottom:24px;">
    <p>مرحباً،</p>
    <p>${textAr}</p>
    ${button('يمكنك رؤية التفاصيل')}
  </div>
  <hr style="border:none;border-top:1px solid #ddd;" />
  <div lang="en" dir="ltr" style="font-family:Arial,sans-serif;text-align:left;margin-top:24px;">
    <p>Hello,</p>
    <p>${textEn}</p>
    ${button('You can see the details')}
  </div>`

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': Deno.env.get('BREVO_API_KEY')!,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'Alghorfa', email: 'feedback@alghorfa.net' },
      to: [{ email: to }], // no names
      subject,
      htmlContent,
    }),
  })

  // Status only: the body can contain email addresses
  if (!res.ok) throw new Error(`Brevo error, status ${res.status}`)
}

Deno.serve(async (req) => {
  // Only our database webhook may call this (it can trigger paid WhatsApp sends)
  const expected = Deno.env.get('WEBHOOK_SECRET')
  const got = req.headers.get('x-webhook-secret') ?? ''
  if (!expected || !safeEqual(got, expected)) {
    return new Response('Unauthorized', { status: 401 })
  }

  try {
    const { record: offer, old_record: old } = await req.json()
    if (!offer?.id || !offer.request_id || !offer.request_creator || !old) {
      return new Response('Bad payload', { status: 400 })
    }

    // What changed?
    const newNotes: { from: string }[] =
      (offer.offer_notes ?? []).slice((old.offer_notes ?? []).length)
    const offerChanged = OFFER_FIELDS.some(
      (f) => JSON.stringify(offer[f]) !== JSON.stringify(old[f])
    )
    let notifyClient = offerChanged || newNotes.some((n) => n.from === 'agent')
    let notifyAgent = newNotes.some((n) => n.from === 'client')

    // Skip anyone who hasn't opened the offer since the previous update
    const waiting = (viewed: string | null) =>
      !!viewed && new Date(viewed) < new Date(old.updated_at)

    if (offer.offer_status === 'not_viewed' || waiting(offer.client_last_viewed)) {
      notifyClient = false
    }
    if (waiting(offer.agent_last_viewed)) notifyAgent = false

    if (!notifyClient && !notifyAgent) {
      return new Response('Nothing to notify', { status: 200 })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const { data: requestInfo, error: reqError } = await supabase
      .from('travel_requests_agent')
      .select('country_name, area_name, offers_number')
      .eq('id', offer.request_id)
      .single()

    if (reqError || !requestInfo) {
      console.error('Travel request not found', reqError?.message)
      return new Response('Travel request not found', { status: 400 })
    }

    const location = `${requestInfo.area_name}, ${requestInfo.country_name}`

    // Company: always by email, with nothing about the client
    const alertAgent = async () => {
      const { data, error } = await supabase.auth.admin.getUserById(offer.agent_id)
      const email = data?.user?.email
      if (error || !email) throw new Error('Agent email not found')

      await sendEmail(
        email,
        `Alghorfa | ${requestInfo.area_name}: رد من العميل / Client reply`,
        `${BASE_URL}/travel-request/${offer.request_id}`,
        `أرسل العميل ملاحظة على ردك لرحلة <strong>${esc(location)}</strong>.`,
        `The client sent a note on your reply for <strong>${esc(location)}</strong>.`,
      )
    }

    // Client: WhatsApp if opted in, otherwise (or if it fails) email
    const alertClient = async () => {
      const [clientRes, userRes] = await Promise.all([
        supabase.from('clients')
          .select('phone_number, whatsapp_opt_in')
          .eq('user_id', offer.request_creator).single(),
        supabase.auth.admin.getUserById(offer.request_creator),
      ])

      const client = clientRes.data
      if (clientRes.error || !client) throw new Error('Client not found')

      // Placeholder accounts (phone signups) use <user id>@alghorfa.net
      const rawEmail: string | null = userRes.data?.user?.email ?? null
      const placeholder = `${offer.request_creator}@alghorfa.net`.toLowerCase()
      const email = rawEmail && rawEmail.toLowerCase() !== placeholder ? rawEmail : null

      const phone = String(client.phone_number ?? '').replace(/\D/g, '')
      const useWhatsapp = !!(phone && client.whatsapp_opt_in)
      if (!useWhatsapp && !email) throw new Error('No way to reach the client')

      // Signed link; the plain link still works after signing in
      let linkSuffix = String(offer.id)
      try {
        const token = await signToken({
          o: String(offer.id),
          u: offer.request_creator,
          e: Date.now() + LINK_DAYS * 24 * 3600 * 1000,
        })
        linkSuffix = `${offer.id}?k=${encodeURIComponent(token)}`
      } catch (e) {
        console.error('Could not sign offer link:', (e as Error).message)
      }

      if (useWhatsapp) {
        try {
          const waRes = await fetch(
            `https://graph.facebook.com/${GRAPH_VERSION}/${Deno.env.get('WA_PHONE_NUMBER_ID')}/messages`,
            {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${Deno.env.get('WA_ACCESS_TOKEN')}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                messaging_product: 'whatsapp',
                to: phone,
                type: 'template',
                template: {
                  name: WA_TEMPLATE,
                  language: { code: Deno.env.get('WA_OFFER_TEMPLATE_LANG') },
                  components: [
                    {
                      type: 'body',
                      parameters: [
                        { type: 'text', text: location },                           // {{1}}
                        { type: 'text', text: String(requestInfo.offers_number) },  // {{2}}
                      ],
                    },
                    {
                      type: 'button',
                      sub_type: 'url',
                      index: '0',
                      parameters: [{ type: 'text', text: linkSuffix }],
                    },
                  ],
                },
              }),
            }
          )
          if (waRes.ok) return
          console.error('WhatsApp error, status', waRes.status)
        } catch (e) {
          console.error('WhatsApp request failed:', (e as Error).message)
        }
        if (!email) throw new Error('Failed to send WhatsApp message')
      }

      await sendEmail(
        email!,
        `Alghorfa | ${requestInfo.area_name}: تحديث على الرد / Reply updated`,
        `${BASE_URL}/offer/${linkSuffix}`,
        `تم تحديث رد على طلب رحلتك إلى <strong>${esc(location)}</strong>.`,
        `A reply to your trip request to <strong>${esc(location)}</strong> was updated.`,
      )
    }

    const results = await Promise.allSettled([
      ...(notifyAgent ? [alertAgent()] : []),
      ...(notifyClient ? [alertClient()] : []),
    ])
    const failed = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[]
    failed.forEach((r) => console.error((r.reason as Error).message))

    return failed.length
      ? new Response('Some notifications failed', { status: 500 })
      : new Response('Notifications sent', { status: 200 })
  } catch (err) {
    console.error('Unexpected error', (err as Error).message)
    return new Response('Internal error', { status: 500 })
  }
})
