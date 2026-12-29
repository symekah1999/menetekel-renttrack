# Switching on releases 2 and 3

Everything keeps working if you skip any of this. A part that isn't set up stays hidden or says what it needs.

## 1. Database (do this first, 5 minutes)

Supabase, **SQL Editor**, **New query**. Paste and run each file in this order. They are safe to run twice.

1. `supabase-expenses.sql` (skip if you have run it before)
2. `supabase-release-2.sql`
3. `supabase-release-3.sql`

This alone switches on: caretaker access, change history, water meters, repairs, move-outs, rent plans, the free side of Ask Menetekel, and tenant links.

## 2. Vercel settings

Project, **Settings**, **Environment Variables**. Add only what you want, mark each as sensitive, then redeploy.

| Turn on | Name | Where it comes from |
|---|---|---|
| Weekly backup, daily reminders | `CRON_SECRET` | Make one: `openssl rand -hex 24` in Git Bash |
| Phone alerts | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Make both: `npx web-push generate-vapid-keys` |
| AI answers and meter photos | `ANTHROPIC_API_KEY` | console.anthropic.com. Charged by use, so set a monthly spend limit there. Optional: `ANTHROPIC_MODEL` |
| SMS reminders | `AT_USERNAME`, `AT_API_KEY`, optional `AT_SENDER` | africastalking.com. Charged per message |
| Automatic Paybill | the `MPESA_*` settings in README | Safaricom Daraja, live app. `MPESA_CALLBACK_SECRET` must be letters and digits only, 16 or more |
| WhatsApp assistant | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | Meta for Developers, WhatsApp. The verify token is any long word you make up |

`SUPABASE_SERVICE_ROLE_KEY` must already be there (it is, if M-Pesa prompts work).

## 3. The last step for each

- **Fingerprint sign-in:** Supabase, Authentication, Passkeys. Turn it on. Relying Party ID: `menetekel-renttrack.vercel.app`. Origin: `https://menetekel-renttrack.vercel.app`. If you may buy your own domain, decide first: changing it later makes everyone add their fingerprint again. Then in the app: Settings, Add this device.
- **Caretaker:** Settings, Team. Approve the person and choose Caretaker.
- **Phone alerts:** Settings, Turn alerts on, on each phone.
- **SMS:** Settings, Paybill and automatic reminders. Send yourself a test, read the preview, then switch it on.
- **Paybill:** same place, Connect the Paybill. Pay KSh 10 yourself with a real account number, such as 2-3, and watch it arrive. Then reverse it.
- **WhatsApp:** in Meta, set the webhook to `https://menetekel-renttrack.vercel.app/api/wa`, enter your verify token, and subscribe to `messages`.

## Good to know

- Tenants' account numbers are floor then unit: `2-3` is Floor 2, Unit 3. `0-67` is the merged Unit 6+7.
- A Paybill payment settles this month first, then the oldest unpaid month. Anything unclear waits in Collect rent.
- SMS, WhatsApp and AI pass some tenant details to outside companies. Tell tenants, and check what Kenya's data protection rules ask of you.
- Vercel's free plan may run the daily jobs up to an hour late.
