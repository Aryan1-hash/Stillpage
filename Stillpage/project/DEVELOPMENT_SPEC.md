# Stillpage development specification

## Scope and priorities

Build an everyday notebook with a daily editor, weekly reflection, a private chat companion, and a consent-based recovery lookup. Use calm, plain language and draw on CBT reframing, DBT grounding, and stress education without diagnosing or implying clinical expertise. Target desktop Chrome on Windows for the first demo. Use React, TypeScript, Vite, Tailwind CSS, Vitest, and the Firebase Web SDK.

Prioritize the notebook, local fallback, privacy preview, and offline crisis flow. Demonstrate a real `ONLY_IN_CLOUD` call over a small, bundled collection of vetted public resources. Add live Reddit retrieval and a Firestore friends circle after the main flow works in the deployed app.

## Private journal and reflection

- Save diary text, mood, energy, sleep, and private chat history in IndexedDB. Offer a local vault wipe. Keep raw content out of backend logs, analytics, Firestore, crash reports, and cloud prompts. Explain that clearing browser site data can erase the vault.
- Use a dedicated Firebase model configured with `InferenceMode.ONLY_ON_DEVICE` for private prompts and local synthesis. Never retry private prompts with a cloud-capable inference mode. If Gemini Nano is unavailable, downloading, or fails, use the offline reflection logic. Start `initializeDeviceModel()` from a user interaction and show download progress, readiness, and errors. Show actual `response.inferenceSource` for successful model calls and label deterministic replies separately. [Firebase Web setup](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started) · [Inference modes](https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options)
- Calculate Weekly Pulse deterministically from mood, energy, and sleep logs. Document the formula and how it handles missing inputs and weeks with little data. Use Gemini Nano for optional narration of trends. Label sample entries as demo data.

## Privacy Airlock and cloud recovery

1. Offer cloud recovery when the local classifier detects `persistent_distress` or when the user asks for outside perspective. A crisis signal takes precedence over either trigger.
2. Derive a short topic query locally from broad categories such as academic burnout or disrupted sleep. Remove personal names, contact details, handles, and URLs. Omit distinctive locations, dates, and combinations of details. If no sufficiently general query can be produced, show bundled resources locally.
3. Show the private text alongside the final query that would be sent. List every recipient and disclose any other request context, such as bundled public excerpts. An approval authorizes the displayed query for that request. Require fresh approval if the query or recipients change. Cancellation sends nothing from that recovery request.
4. Use a separate model with `InferenceMode.ONLY_IN_CLOUD` via Firebase AI Logic and `GoogleAIBackend`. Configure `gemini-3.5-flash-lite` explicitly and test that model with the demo’s Firebase project. Firebase lists requests to `gemini-2.5-flash` as routing to `gemini-3.5-flash-lite` starting December 1, 2026. [Supported Firebase models](https://firebase.google.com/docs/ai-logic/models)
5. Give Cloud Gemini only the approved query and vetted public source material. Return a short synthesis with source links. Pass the result to the private companion only through the local model path. If cloud recovery fails, surface the error and allow access to the bundled resources. Keep any privacy audit in IndexedDB and record routing and consent decisions without storing prompt bodies in the audit.

For optional live Reddit lookup, deploy `/api/reddit-search` as a backend endpoint alongside the static site. Before enabling live retrieval, confirm Reddit access and applicable terms. Include the backend and Reddit in the consent preview, pass the same approved query, and filter results for relevance and safety. Strip usernames and other personal details before using excerpts. Treat fetched content as untrusted source material. [Reddit Data API Terms](https://redditinc.com/policies/data-api-terms)

## Offline crisis support

- Classify locally into `calm`, `rough_day`, `persistent_distress`, and `crisis`. Run a deterministic check on each relevant input before waiting for model inference. If the deterministic check identifies a crisis, immediately display help. A local model can surface additional concerns and must not override an active crisis result. Keep an always-visible way to open help manually.
- For crisis signals, stop the recovery flow and show location-appropriate contact information, emergency guidance, and a brief grounding exercise. Store the contact details as bundled content with jurisdiction, hours, source URL, and last verification date. Verify entries with the relevant service before shipping, including the intended coverage of India’s Tele-MANAS and 988 in the relevant countries. Keep web directories such as Find a Helpline as optional links. They require connectivity.
- Cache the app shell and bundled crisis content after the first successful online visit. Make the notebook, deterministic reflection, and crisis panel work after a reload with the network disabled and Gemini Nano unavailable. Show when offline setup is ready.
- Describe how counselors or psychotherapists, clinical psychologists, and psychiatrists can help. Account for regional differences in qualifications, scope of practice, and referral routes.

## Optional friends circle

Get explicit opt-in before sharing a 1–5 wellness status, streak count, or a tag from a fixed list. Show what will be shared and with whom. Use authenticated membership and Firestore Security Rules so only authorized circle members can read shared records. Users can revoke sharing and remove their published status. Avoid leaderboards and show that shared wellness status is visible to members of the circle. [Firestore Security Rules](https://firebase.google.com/docs/firestore/security/get-started)

## Implementation map

| Area | Implementation |
| --- | --- |
| Project setup | `package.json`, `tsconfig.json`, `vite.config.ts`, `LICENSE`, and `.env.example` define the MIT-licensed web app and its environment variables. `firebase.json` configures static hosting. |
| Local data and safety | `src/lib/storage.ts` manages the IndexedDB vault and detects stale saves from competing tabs. `src/lib/journal.ts` computes check-in trends. `src/lib/privacy.ts` classifies signals and chooses a query from a fixed vocabulary. |
| Firebase and inference | `src/lib/firebase.ts` configures Firebase AI Logic and optional App Check. `src/lib/hybridAi.ts` keeps local and cloud inference separate and uses Chrome’s local Prompt API when Firebase is unconfigured. |
| React and offline loading | `src/App.tsx` and `src/components` implement the editor, weekly summary, private chat, recovery, privacy activity, and support. The production build precaches the app shell and bundled support resources. |
| Recovery resources | `src/lib/resources.ts` bundles the public source links, original notes, and regional support information. A deployed Reddit endpoint and Firestore sharing are follow-on features. |
| Tests | `src/lib/__tests__` covers calendar boundaries, wellness math, storage, safety rules, and the outgoing query. `tests/notebook.spec.ts` exercises the production build in Chrome. |

## Acceptance checks

| Scenario | Expected result |
| --- | --- |
| Chrome local model unavailable, still downloading, or returning an error | Private prompts use the deterministic fallback. A network assertion confirms no raw entry or chat content leaves the browser. |
| Persistent distress or an explicit request for recovery resources | Cloud recovery waits for approval. Cancellation issues no recovery call. On approval, the user-derived text sent matches the preview exactly. |
| Crisis signal with the app reloaded offline after initial setup | The crisis panel opens with regional contact details and grounding steps. No model download or network call is required. Manual access also works. |
| Deployment on the demo URL | Verified on Windows Chrome with a configured Firebase project. Local and cloud calls show their actual inference source. Any optional API endpoint works from the deployed site. |
| Friends circle enabled | An unauthorized account cannot read shared records. Revoking sharing removes the published status. |

Weekly Pulse averages the available mood, energy, and sleep values for each date. The seven-day average gives equal weight to each date with a check-in and needs at least two dates. A skipped measure contributes no value. The displayed per-measure averages use only dates where that measure was logged.

## Hackathon submission

The original project notes listed November 30, 2026 at 2:00 p.m. PST (December 1 at 3:30 a.m. IST) as the deadline and a three-minute demo limit. Both still need verification in the official rules. Confirm those details, any contest-specific SDK version, and the submission checklist before relying on them. Prepare a working demo, a public repository with its license, a project description, and a video showing local reflection, explicit approval for cloud recovery, and offline access to crisis resources.
