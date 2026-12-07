# 💗 Lovestory (with accounts)

A Facebook-style dating network in pink, only for people looking for love. Real sign-up and login, profiles, likes, mutual matches, private chat and a love-story feed, powered by [Supabase](https://supabase.com) (free tier).

Without Supabase configured, the app runs as a local demo with fictional profiles.

## Setup (about 10 minutes)
1. Create a free project at supabase.com.
2. **SQL Editor** → paste all of `supabase.sql` → Run. This creates the tables and the Row Level Security rules (people only see their own likes and chats; only matched people can message each other; age must be 18+).
3. **Project Settings → API**: copy the *Project URL* and the *anon public key* into `config.js`.
4. **Authentication → URL Configuration**: set *Site URL* to your GitHub Pages address.
5. Push to GitHub (branch `main`), then **Settings → Pages → Source: GitHub Actions**.

## Video calls
Matched people can start a 📹 video call from the chat. It uses WebRTC (peer-to-peer, encrypted) and Supabase Realtime only to connect the two people; no video passes through your server.
- Needs HTTPS (GitHub Pages is) and camera/microphone permission in the browser.
- In Supabase, **Realtime settings**: leave public channels allowed (do not enable "private only").
- About 1 in 5 connections on strict networks (mobile carriers, offices) fail without a TURN relay. Add a TURN service (for example Cloudflare, Twilio or Metered) to `ICE_SERVERS` in `config.js`.
- Calls are one-to-one and only between matched people. Ringing from non-matches is ignored.

## Before a public launch
- Add **report and block** buttons, and someone to moderate.
- Add a privacy policy and terms. "Interested in" and profile data can reveal sexual orientation, which is special-category data under GDPR, so get explicit consent and offer data deletion (the Delete account button removes everything).
- Add profile photos with moderation (Supabase Storage), and consider photo or ID verification against fake profiles.
- Chat refreshes every 6 seconds; switch to Supabase Realtime for instant delivery.

## Files
`index.html` app · `accounts.js` Supabase layer and video calls · `config.js` your keys · `supabase.sql` database · `.github/workflows/pages.yml` deployment
