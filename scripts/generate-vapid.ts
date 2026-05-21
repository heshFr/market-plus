/**
 * Generate VAPID keys for web push.
 *
 *   npx tsx scripts/generate-vapid.ts
 *
 * Outputs two lines you can paste into `.env`:
 *   NEXT_PUBLIC_VAPID_PUBLIC_KEY=...
 *   VAPID_PRIVATE_KEY=...
 *   VAPID_SUBJECT=mailto:notifications@marketpulse.app
 */
import webpush from "web-push";

const keys = webpush.generateVAPIDKeys();
process.stdout.write(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${keys.publicKey}\n`);
process.stdout.write(`VAPID_PRIVATE_KEY=${keys.privateKey}\n`);
process.stdout.write(`VAPID_SUBJECT=mailto:notifications@marketpulse.app\n`);
