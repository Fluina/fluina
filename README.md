This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Trust the project config, install its tools, and start the development servers:

```bash
mise trust
mise install
mise exec -- bun install --frozen-lockfile
mise run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

### Component development

Run Storybook with `bun run storybook` to develop UI components in isolation.
Stories are colocated with components using the `*.stories.tsx` naming pattern.
Build a static Storybook with `bun run build-storybook`.

Environment variables are stored in the SOPS-encrypted `.env.json` and loaded
by mise. Keep the age identity outside the repository. To edit the file, set
`SOPS_AGE_KEY_FILE` to that identity file and run `mise exec -- sops .env.json`.
`OPENROUTER_API_KEY` is required. `OPENROUTER_MODEL` is optional and defaults
to `openrouter/free`, which routes requests to an available free model.
Voice transcription uses the browser's built-in SpeechRecognition API when
available. Browser support and network requirements depend on the browser's
recognition service.
OpenRouter account privacy settings (including Zero Data Retention) can exclude
all free providers. If that happens, choose a compatible model/provider or
review the account's [Privacy Settings](https://openrouter.ai/settings/privacy).

### Deploy the Fluina API

The root `render.yaml` includes a `fluina-api` Docker web service. Deploy it as
a Render Blueprint and provide `MISE_SOPS_AGE_KEY` when prompted. Use the
`AGE-SECRET-KEY-...` identity line from your local age identity file; keep it
private and do not add it to the repository. The API container loads the
committed SOPS-encrypted `.env.json` through mise, so the API secrets remain
managed there rather than being duplicated in Render.
After the service is live, verify its public URL by opening `/api/ask/time`;
it should return a JSON object containing `now`.

Set `NEXT_PUBLIC_API_URL` to the API service's public base URL, without a
trailing slash or `/api`, in the environment used to build the Next.js site.
For local builds, update `NEXT_PUBLIC_API_URL` in `.env.json` using SOPS. For a
frontend built by a hosting provider such as Vercel, set
`NEXT_PUBLIC_API_URL` in that project's build environment; the encrypted
environment file is loaded locally and by the API container, not by Vercel.

Rebuild and redeploy the frontend after changing this value because Next.js
embeds `NEXT_PUBLIC_` variables into the client bundle at build time. Keep
`http://localhost:3001` only when intentionally using a local API server.

### User attachment uploads

The Fluina API uploads attachments directly from the browser to a **private**
Cloudflare R2 bucket, then passes short-lived signed URLs to OpenRouter for
images and PDFs. Text attachments are read by the API from that bucket. Set
these variables in the encrypted `.env.json`, using an R2 token with access to
the private upload bucket:

- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_UPLOAD_BUCKET`: the private bucket for user attachments.

The upload bucket must allow browser `PUT` requests from the Fluina site origin
with the `Content-Type` request header. Configure a one-day R2 lifecycle
expiration rule for the `uploads/` prefix in this bucket. Uploads use random
object keys in a shared prefix; there is no per-user account or folder.
Fluina attempts to delete uploaded objects when AI processing ends or fails;
the one-day lifecycle rule is a fallback for abandoned uploads or failed
deletions. Fluina does not impose attachment count or file-size caps, but R2,
OpenRouter, and selected model/provider limits still apply.

## Manim visual answers

When the user explicitly requests a mathematical animation, the API sends a
validated video scene description to the separate Manim renderer in
`renderer/`. The server renderer produces videos only; generated Python is
never executed. Static or interactive diagrams belong to a future client-side
renderer.

Deploy the root `render.yaml` as a Render Blueprint, then store these variables
for the Fluina API in the encrypted `.env.json`:

- `MANIM_RENDERER_URL`: the public URL of the Render service, without a trailing
  slash.
- `MANIM_RENDERER_TOKEN`: the same secret value as the renderer's `RENDER_TOKEN`.

On the renderer, Render's Blueprint generates `RENDER_TOKEN` and asks for the
Cloudflare R2 settings. Finished media is uploaded to a **private** R2 bucket
under `media/` and served through signed URLs that expire after 24 hours:

- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`: an R2 API token
  with Object Read & Write on the media bucket.
- `R2_BUCKET`: the bucket name.

No Render disk is needed. The renderer also compiles the bounded vector-point preprocessing helper with
Cython. Cython does not accelerate Manim's Cairo/FFmpeg rendering itself, so
any broader speed claim should be based on measured render timings.

Video scenes support axes, plots, points, segments, circles, formulas, and
step-by-step captions. The AI can animate plot expressions, point positions,
and formula steps across keyframes; the renderer uses Manim's `-qm` quality
preset (1280×720 at 30 fps) to stay within the free Render plan's resources.
Configure a one-day R2 lifecycle expiration rule for the `media/` prefix in the
renderer's bucket. Keep public access disabled. The bucket's CORS policy
should allow `GET` and `HEAD` from the Fluina site origin so generated videos
and captions can be loaded in the browser.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
