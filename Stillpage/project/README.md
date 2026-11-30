# Stillpage

Stillpage is a private daily notebook for journaling, tracking mood, energy, and sleep, and reflecting on the week. It is designed for everyday use and makes no clinical assessment. On supported desktop Chrome installations, Gemini Nano powers private reflection on the device. When a user wants outside perspective, Stillpage offers a separate, consent-based cloud lookup.

## What’s included

- A dated journal with mood, energy, and sleep check-ins, saved in the local browser vault.
- A seven-day wellness view, daily and weekly reflections, and private chat. Stillpage uses deterministic reflections when an on-device model is unavailable.
- A Privacy Airlock that previews the exact topic query before sending it to Cloud Gemini. A bundled collection of public resources works offline.
- Regional crisis contacts, a grounding exercise, and a specialist guide available after an offline reload.
- A local activity log for cloud recovery and a control to clear the browser vault.

## Judge testing

Open the [hosted Stillpage demo](https://stillpage-cfeaf405.web.app/). The demo is free to use and needs no account or credentials.

1. To try Gemini Nano, open the demo in desktop Chrome on a device that meets the [Prompt API requirements](https://developer.chrome.com/docs/ai/prompt-api#review-the-hardware-requirements). In **Privacy & settings**, select **Set up local model** and wait for Gemini Nano to report that it is ready. If Chrome needs to download the model, leave the tab open on an unmetered connection.
2. Open **Private chat** and send a fictional note, such as “I felt tired after work today.” A reply marked **On-device Gemini** confirms that the Firebase AI Logic SDK reported `on_device`. Chrome profiles without a usable model show **Local reflection** when Stillpage uses its built-in prompts.
3. To try Cloud Gemini, go to **Today’s page**, enter a fictional note about work stress, and select **Explore resources**. Review the topic in the Privacy Airlock, then select **Send to Cloud Gemini**. The hosted app uses Firebase App Check, and a successful response is marked **Cloud Gemini**.

## Run locally

Use Node.js 20.19+ in the 20.x line, or Node.js 22.12 or newer:

```bash
npm ci
npm run dev
```

To test a production build and its offline support, run `npm run build` and then `npm run preview`. Open the preview online once and wait for **Privacy & settings → Offline access** to show **Ready**. You can then reload the page offline. The app uses React, TypeScript, Vite, Tailwind CSS, and Firebase `13.4.0`.

### Compare the UI designs

Add `?design=folio`, `?design=desk`, or `?design=daybook` to the local app URL. The **Design preview** buttons let you switch layouts without leaving the current screen or losing an unsaved draft. All three use the same local notebook. Open the URL without a design parameter to return to the original layout.

### Set up Firebase and Gemini Nano

1. Use desktop Chrome 139 or later on a supported Windows machine. Check the requirements for your Chrome profile volume and hardware. The Prompt API lists at least 22 GB of free space and either more than 4 GB of GPU VRAM or at least 16 GB of RAM with four CPU cores. [Chrome Prompt API requirements](https://developer.chrome.com/docs/ai/prompt-api)
2. Follow Firebase’s Web setup for the Prompt API. Its localhost guide currently lists `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` and a browser restart. Use **Privacy & settings → Set up local model** to initialize Gemini Nano and see the reported progress. The app uses built-in reflections while the model downloads or when local inference is unavailable. Without Firebase configuration, it can use Chrome’s Prompt API directly. [Firebase Web setup](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)
3. For cloud recovery, register a Web app in Firebase, enable AI Logic with the Gemini Developer API, and copy `.env.example` to `.env.local` before filling in the Firebase Web configuration. Set up App Check for the deployed app and use its debug provider only for local testing. Keep Gemini API keys and App Check debug tokens out of committed files and deployed builds. [Firebase AI Logic setup](https://firebase.google.com/docs/ai-logic/get-started) · [App Check debug provider](https://firebase.google.com/docs/app-check/web/debug-provider)

## What leaves the device

| Feature | Data handling |
| --- | --- |
| Journal, wellness logs, and private chat | Raw entries, logs, and chat history stay in IndexedDB. Any inference using them runs with `ONLY_ON_DEVICE`; if the model is unavailable, reflection falls back locally. |
| Cloud recovery | After a user approves the Privacy Airlock preview, Cloud Gemini receives the exact short, redacted topic query shown in the preview and gets context from a vetted public resource collection. The preview identifies the recipient and any other data sent. |
| Crisis support | The app displays vetted regional contact details and a short grounding exercise from bundled content. These display locally after offline setup, including after a reload. Calls, texts, and external websites depend on the relevant service or connection. |

The browser stores the notebook for this device and profile. Clearing site data can erase it. IndexedDB storage alone does not protect entries from someone with access to the profile.

## Tests and hosting

```bash
npm test
npm run test:e2e
```

The browser tests use installed desktop Chrome and a production build with an isolated Firebase test configuration. They simulate model availability and Cloud Gemini responses and exercise the real Firebase SDK, local browser storage, the consent flow, and offline reloads. Live Gemini inference requires a configured Firebase project or a Chrome installation with a usable on-device model.

After configuring a Firebase Web app, deploy the production build with `npx firebase-tools deploy --only hosting --project YOUR_PROJECT_ID`. For a deployment with AI Logic, register the hosted domain with App Check and configure its public reCAPTCHA Enterprise site key before building. Unconfigured deployments still support local journaling and bundled recovery resources.

The [development specification](DEVELOPMENT_SPEC.md) contains the architecture, acceptance checks, and follow-on plans for a friends circle and live Reddit lookup. Submission requirements are listed in the [official #BuildHybridAI rules](https://firebasehybridaihackathon.devpost.com/rules).
