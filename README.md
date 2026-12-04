This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Programmes and runner stories

Editorial content is stored in Supabase. Apply `supabase/migrations/20261204150000_editorial_programmes_and_stories.sql` to the existing project after the base profile schema is installed. It creates the programme and story tables, row-level security policies, the public `editorial-media` image bucket, and the two supplied 2027 programme records. The migration is safe to re-run and does not create duplicate programme rows.

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or the legacy anon key) in `.env.local`. Give trusted editors the `super_admin`, `event_manager`, or `content_moderator` role in `profiles`; they can manage content from `/admin?tab=programmes` and `/admin?tab=stories`.

Runner stories remain drafts until an editor records permission and a publication date. Record the permission method and which story/media it covers; do not publish identifiable people without their approval. The supplied programme copy labels unconfirmed information as pending, and no runner stories or profiles are seeded.

## Community gallery

Apply `supabase/migrations/20261204152700_community_gallery.sql` after the profile and editorial migrations. It creates album, photograph, and private permission-record tables with editor-only write policies, plus the private `community-gallery` Storage bucket. Gallery uploads keep original files and create WebP thumbnail/display derivatives; public pages use same-origin image and download routes that only serve photographs in published albums. Individual originals and published album ZIP files are downloadable without an account.

Manage albums at `/admin?tab=gallery`. Save an album draft before uploading images, choose its cover, record permission, then publish. Event selection uses the persistent events table and copies its title/date/category into the album record; standalone activities can be created without an event.

## Event publishing and sharing

Apply `supabase/migrations/20261204221200_protect_profile_roles.sql` after the profile schema to prevent authenticated members from changing profile roles. Assign trusted roles through the Supabase SQL editor or another trusted server-side process, never from a client-editable profile field.

Apply `supabase/migrations/20261204223000_persistent_events.sql` after the profile schema. It adds persistent event and RSVP tables, role-based row security, atomic capacity checks, and safe public read access. Event admins create events from `/events/new` or the admin Events tab. Published upcoming events appear on the homepage and event index; drafts remain private. Each event has a stable `/events/<slug>` URL, canonical metadata, social preview title/description/image, and a share button. Add a public event image URL in the event form to use it on the page and in link previews.

Apply `supabase/migrations/20261204232200_recurring_events.sql` after the persistent events migration. Event admins can create one-off events or recurring series, weekly or at a custom day/week/month interval, ending on a date or continuing forever. Each occurrence has its own event page and RSVP list. Forever series generate occurrences up to 12 months ahead as event listings are requested; finite series can run for up to five years. Accounts with `super_admin`, `event_manager`, or `content_moderator` roles see the Admin dashboard link on `/dashboard`.

## Account recovery and email sign-in

The login page supports password sign-in, email-link/code sign-in, and password recovery. In Supabase Authentication URL Configuration, set the production Site URL and allow the callback route for each environment, such as `http://localhost:3000/auth/callback`, `http://127.0.0.1:3100/auth/callback`, and `https://your-site.example/auth/callback`. The app uses the current request origin, so add the actual local and deployed origins you use.

WAGMI-branded templates for authentication and security emails are in `supabase/templates` and the CLI-supported templates are configured in `supabase/config.jsonc`. The production project uses custom SMTP. Apply the sign-in template in Supabase under **Authentication → Emails → Templates → Magic Link**: it includes both `{{ .Token }}` and `{{ .ConfirmationURL }}` so people can enter the emailed code on `/login` or use the secure link. The app verifies entered codes through Supabase Auth; codes are single-use and expire according to the Auth configuration. The Password Recovery template uses `{{ .ConfirmationURL }}` so the app can establish a reset session before accepting a new password. Use a verified WAGMI sender address and set the sender display name to WAGMI Club; keep SMTP credentials out of source control.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
