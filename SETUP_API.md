# Own model + Business API: setup

This adds three things to The Human Text:

1. **Our own trained humanizer** (Hugging Face `AAYHtech/humanizer`) served on **Modal**, used for the
   `normal` style. Claude stays as the automatic backup and for Arabic and the other styles.
2. **API keys** for businesses (create / list / revoke). Only a SHA-256 hash of each key is stored.
3. A **public API**: `POST /v1/humanize`, `GET /v1/account`, plus a **/developers** page with docs.

Nothing changes for users until you set the Modal settings in step 2. Until then everything keeps using Claude.

---

## 1. Put the model online (Modal)

Run on your Mac, inside this project folder:

```bash
pip install modal
modal setup                                   # opens the browser to log in
modal secret create humanizer-secrets \
  HF_TOKEN=hf_your_read_token \
  HUMANIZER_API_KEY=pick-a-long-random-password
modal deploy modal/serve_humanizer.py
```

Modal prints a URL like `https://<you>--thehumantext-humanizer-serve.modal.run`.

Test it (the first call can take a few minutes while the GPU starts and downloads the model):

```bash
HUMANIZER_API_KEY=pick-a-long-random-password modal run modal/serve_humanizer.py
```

**After each new model version** is published by the Colab notebook, run `modal deploy modal/serve_humanizer.py`
again so new GPU instances load it. (To pin a version: `MODEL_REVISION=v3 modal deploy ...`.)

**Cost control:** the server scales to zero 5 minutes after the last request, so you pay only while it's working.
The first request after it sleeps is slow (cold start). If the model doesn't answer in time, the site
automatically uses Claude for that request, so users still get a result.

## 2. Connect the site to the model (Convex)

```bash
npx convex env set MODAL_HUMANIZER_URL https://<you>--thehumantext-humanizer-serve.modal.run
npx convex env set MODAL_HUMANIZER_KEY pick-a-long-random-password
# optional: which styles use our model (default: normal)
npx convex env set OWN_MODEL_STYLES normal
```

For production, add `--prod` to each command.

## 3. Deploy the code

```bash
npx convex dev          # (or: npx convex deploy) pushes the new tables + functions, regenerates types
```

Then deploy the website as usual (Vercel). The site proxies `https://<your-domain>/v1/...` to Convex
using `NEXT_PUBLIC_CONVEX_SITE_URL` (already set if login works).

## 4. Try the API

1. Open `/developers`, sign in, click **Create key**, copy the key.
2. Run:

```bash
curl https://<your-domain>/v1/humanize \
  -H "Authorization: Bearer tht_..." \
  -H "Content-Type: application/json" \
  -d '{"text": "Furthermore, it is important to note that AI has transformed many industries.", "style": "normal"}'
```

## What changed in the code

| File | Change |
|---|---|
| `modal/serve_humanizer.py` | New: GPU server for our model (vLLM, OpenAI-compatible, API-key protected) |
| `convex/humanize.ts` | Uses our model for `OWN_MODEL_STYLES`, falls back to Claude on errors; API flow (`apiHumanize`, `reserveForApiKey`); daily spend cap now counts Claude usage only |
| `convex/apiKeys.ts` | New: create (key shown once), list, revoke; max 5 active keys |
| `convex/http.ts` | New routes `POST /v1/humanize`, `GET /v1/account` |
| `convex/schema.ts` | New `apiKeys` table; `usageLog` gets optional `engine` and `source` |
| `app/developers/page.tsx` | New Developers page: keys + API docs |
| `app/page.tsx` | "API" link in the header |
| `next.config.ts` | Rewrite `/v1/*` to Convex HTTP actions |

## Notes

- API requests use the same word balance and plan limits as the website (1,000 words/request on Free, 3,000 on paid).
- Rate limit: 60 requests per minute per key.
- Usage logs now record which engine answered (`own` or `claude`) and where the request came from (`web` or `api`),
  so the admin stats can show how much traffic our own model handles.
