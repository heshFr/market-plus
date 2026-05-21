import { ingestGdeltEvents } from "./ingest-gdelt.js";

console.log("Starting GDELT ingestion...");
const summary = await ingestGdeltEvents();
console.log("GDELT ingest:", summary);
process.exit(0);
