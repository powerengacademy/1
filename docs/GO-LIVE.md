# Go-Live Runbook — exactly what the founder does

Do these in order. **Test mode first, live last.** Code is green (tsc/lint/tests/build);
these are the steps only you can do. Anything marked **[decision]** is your call.

---

## 0. Admin access (do this first — you'll need it throughout)
1. Sign up a normal account with your email on the running app.
2. Mint yourself admin (service-role, one command from the project root with `.env.local` filled):
   ```
   node scripts/make-admin.mjs you@email.com
   ```
   (Or in the Supabase SQL editor: `update public.profiles set role='admin' where id =
   (select id from auth.users where email='you@email.com');`)
3. Open **`/admin`** (or account menu → **Admin**). You now see revenue/MRR, the verified
   pass rate, the funnel, content-verification status, and the **Emergency stop**.
4. **Emergency stop** (on `/admin`): "Take the site offline" → public sees a maintenance
   page instantly; you keep access via `/login` → `/admin`. Set a bypass password to make
   it a private password wall instead (needs `SITE_LOCK_SECRET` set — see §4).

## 1. Database migrations
Apply **`supabase/migrations/0001` … `0028`** to your production Supabase project, then
regenerate the types:
```
supabase link --project-ref <your-ref>     # cewemlneczypgwhzypbh if it's the current DB
supabase db push                            # applies any unapplied migrations
npm run db:types                            # regenerate src/lib/supabase/database.types.ts
```
Key ones to confirm landed: **0027** (locks pass_reports.verified to admins) and **0028**
(the emergency-stop table). If `db push` is awkward, paste each unapplied migration into the
Supabase SQL editor in order.

## 2. The hero video  [your task — it's the biggest perf blocker]
`public/PEP.Mainpage.BGVideo.mp4` is **306 MB** — it must be compressed or CWV stays red.
Re-encode to a short, web-optimized loop (run locally with ffmpeg):
```
ffmpeg -i "PEP.Mainpage.BGVideo.mp4" -t 12 -an -vf "scale=-2:1080" \
  -c:v libx264 -preset slow -b:v 3M -movflags +faststart "hero-1080.mp4"
ffmpeg -i "hero-1080.mp4" -an -c:v libvpx-vp9 -b:v 2M "hero-1080.webm"   # optional, smaller
ffmpeg -i "hero-1080.mp4" -frames:v 1 -q:v 3 "public/diagrams/hero-poster.jpg"   # poster
```
Target **< 6–8 MB**. Replace the file in `public/`, delete the 306 MB original (and the
duplicate in `content/Main Page Video/`). The component already gates it to desktop +
good connections and has a pause control; it just needs a small file.

## 3. Marketing copy  [decisions]
Three items the audit flagged as honesty/legal risk — tell me your call and I'll apply it:
- **"100% pass rate"** big-stat (`src/app/(marketing)/page.tsx`). It has no sample size and
  isn't driven from real data. Pick one: **(a)** hide the % until there's a credible verified
  N (drive from `pass_reports`), **(b)** keep it with the visible clause (your earlier choice),
  or **(c)** replace with a non-quantitative trust line. **(a) is the safe, gold-standard one.**
- **"team of engineers and learning scientists" / "reviewed by a 1st-class chief"** (hero +
  /science). Confirm each is literally true, or I soften to the verifiable version.
- **`EXTERNAL_REFERENCE_FEES`** in `src/modules/payments/pricing.ts` (PanGlobal ~$1,400–1,500;
  ABSA $113.10) — re-verify against the live sources and I'll bump `verifiedOn`.

## 4. Environment variables (production)
Set on your host (Vercel → Project → Settings → Environment Variables):
- `NEXT_PUBLIC_SITE_URL=https://powerengacademy.com`
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `ANTHROPIC_API_KEY` (+ `ANTHROPIC_MODEL`)
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `SITE_LOCK_SECRET` = any long random string (enables the emergency-stop password wall)
- **`ALLOW_DRAFT_CONTENT` — leave UNSET/off in production** (on, it bypasses the lesson paywall)
- (later) `RESEND_API_KEY`, analytics keys, embeddings key (only when you wire the tutor RAG)

## 5. Stripe  [test mode first]
In the Stripe dashboard (**Test mode** toggle ON), create one **Price** per row and set its
`lookup_key` to the exact string:

| lookup_key | type | CAD |
|---|---|---|
| `paper_pass_4th` | one-time | 399 |
| `paper_pass_3rd` | one-time | 449 |
| `class_pass_4th` | one-time | 699 |
| `class_pass_3rd` | one-time | 1,499 |
| `practice_monthly` | recurring / month | 149 |
| `corporate_seat` | recurring / year | (per seat) |

Then: **Webhooks → Add endpoint** = `https://<your-domain>/api/stripe/webhook`, events:
`checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`customer.subscription.created/updated/deleted`, `charge.refunded`, `charge.dispute.created`.
Copy the signing secret into `STRIPE_WEBHOOK_SECRET`. Create a **100%-off promo code** and
walk the whole funnel (signup → checkout → entitlement → lesson/tutor) in test mode. When
clean, repeat the 6 Prices + webhook in **Live mode** and swap to live keys.

## 6. Domain
1. Vercel → Project → Settings → **Domains** → add `powerengacademy.com` (+ `www`).
2. At your registrar, add the DNS records Vercel shows (A `76.76.21.21` for the apex, CNAME
   `cname.vercel-dns.com` for `www`, or Vercel nameservers).
3. Confirm `NEXT_PUBLIC_SITE_URL` matches the live origin. SSL is automatic.

## 7. Pre-flip checklist (Definition of Done)
- [ ] Migrations 0001–0028 applied; types regenerated.
- [ ] Hero video < 8 MB + poster; 306 MB original deleted.
- [ ] Copy decisions applied (§3).
- [ ] Stripe **live** prices + webhook; one real end-to-end purchase tested.
- [ ] `ALLOW_DRAFT_CONTENT` off; `SITE_LOCK_SECRET` set.
- [ ] Content safety: you've spot-checked the corrections + thin-bank questions you signed off.
- [ ] Lighthouse green on the landing page (after the video).

Open items still mine, not yours: the diagram track (paused, `content-verification/DIAGRAMS.md`)
and any new findings. Everything in this file needs your accounts/credentials — say the word
on the §3 copy decisions and I apply them immediately.
