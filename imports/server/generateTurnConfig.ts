import crypto from "node:crypto";
import { Random } from "meteor/random";

function generateTurnConfig() {
  const turnServer = process.env.TURN_SERVER;
  const turnSecret = process.env.TURN_SECRET;
  if (!turnServer || !turnSecret) {
    return undefined;
  }

  // Generate a username/credential that the TURN server will accept.

  // 3 days in seconds should be more than enough to get through hunt.
  // I sincerely doubt that any browser tab will be on a single call for that
  // long.
  const validityWindow = 3 * 24 * 60 * 60;
  const validUntil = Math.floor(Date.now() / 1000) + validityWindow;
  const nonce = Random.id();
  const username = `${validUntil}:${nonce}`;

  const hmac = crypto.createHmac("sha1", turnSecret);
  hmac.update(username);
  const credential = hmac.digest("base64");

  return {
    urls: turnServer,
    username,
    credential,
  };
}

export default generateTurnConfig;
