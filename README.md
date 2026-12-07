# 💗 Lovestory (with accounts)

A Facebook-style dating network in pink, only for people looking for love. Real sign-up and login, profiles, likes, mutual matches, private chat and a love-story feed, powered by [Supabase](https://supabase.com) (free tier).

Without Supabase configured, the app runs as a local demo with fictional profiles.

## Setup (about 10 minutes)
1. Create a free project at supabase.com.
2. **SQL Editor** → paste all of `supabase.sql` → Run. This creates the tables and the Row Level Security rules (people only see their own likes and chats; only matched people can message each other; age must be 18+).
3. **Project Settings → API**: copy the *Project URL* and the *anon public key* into `config.js`.
4. **Authentication → URL Configuration**: set *Site URL* to your GitHub Pages address.
5. Push to GitHub (branch `main`), then **Settings → Pages → Source: GitHub Actions**.

## New in this version
- **Landing page** with sign-up and login.
- **Profile photos** (stored in Supabase Storage, resized to 640 px JPEG, max 2 MB).
- **Report and block** buttons on profiles and in chat. Blocked people can no longer see or message you. Read reports in Supabase, Table Editor, `reports`.
- **Instant chat** (Supabase Realtime) and **unread badges**.
- To upgrade an existing project, run `supabase-update.sql` once in the SQL Editor. For a fresh project run `supabase.sql` first, then `supabase-update.sql`.

## Filters, richer profiles and admin
- **Discover filters:** search by name, city or interest; filter by age, goal and interest.
- **Richer profiles:** up to 4 photos, job, education, height and children.
- **Admin page:** run `supabase-update2.sql`, then make yourself admin with the one-line `insert into admins ...` at the bottom of that file (put in your own email). An **Admin** tab appears with reports, a member list, and **Delete profile and ban**.
- User text is now escaped before it is shown, so profiles cannot inject HTML.

## Video calls
Matched people can start a 📹 video call from the chat. It uses WebRTC (peer-to-peer, encrypted); Supabase Realtime only connects the two people, no video passes through your server.
- Needs HTTPS (GitHub Pages is) and camera/microphone permission. If there is no camera, the call falls back to audio only.
- Both people must have the site open. Test with **two different devices** (two tabs on one computer fight over the same camera).
- In Supabase, **Realtime settings**: leave public channels allowed (do not enable "private only").
- **Different networks (phone on mobile data and a laptop on Wi-Fi) need a TURN relay.** The app ships with a shared public one that may be slow or stop working. For reliable calls create a free account at metered.ca, copy your TURN credentials URL (it ends with `?apiKey=...`) and paste it into `TURN_URL` in `config.js`. Other TURN services work too via `ICE_SERVERS`.

## Before a public launch
- Add **report and block** buttons, and someone to moderate.
- Add a privacy policy and terms. "Interested in" and profile data can reveal sexual orientation, which is special-category data under GDPR, so get explicit consent and offer data deletion (the Delete account button removes everything).
- Add profile photos with moderation (Supabase Storage), and consider photo or ID verification against fake profiles.
- Chat refreshes every 6 seconds; switch to Supabase Realtime for instant delivery.

## Files
`index.html` app · `accounts.js` Supabase layer and video calls · `config.js` your keys · `supabase.sql` database · `.github/workflows/pages.yml` deployment
