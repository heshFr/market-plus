import { encryptCredentials, decryptCredentials } from "./crypto.js";

const sample = { kind: "groww" as const, apiKey: "test_key_xyz", apiSecret: "shh" };
const blob = encryptCredentials(sample);
console.log("ciphertext bytes:", blob.length);
const round = decryptCredentials<typeof sample>(blob);
console.log("round-trip ok:", round.apiKey === sample.apiKey && round.apiSecret === sample.apiSecret);
