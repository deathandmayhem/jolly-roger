import crypto from "node:crypto";
import { Random } from "meteor/random";

function generateTurnConfig() {
  const turnServer = process.env.TURN_SERVER;
  if (!turnServer) {
    return undefined;
  }

  const turnSecret = process.env.TURN_SECRET;
  if (!turnSecret) {
    // Fixed credentials never expire and are visible to everyone who joins a
    // call, so only use them if we can't generate short-lived ones.
    const username = process.env.TURN_USERNAME;
    const credential = process.env.TURN_CREDENTIAL;
    if (!username || !credential) {
      return undefined;
    }
    return { urls: turnServer, username, credential };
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
