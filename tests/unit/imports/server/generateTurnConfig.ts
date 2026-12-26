import crypto from "node:crypto";
import { assert } from "chai";
import generateTurnConfig from "../../../../imports/server/generateTurnConfig";

const VARS = [
  "TURN_SERVER",
  "TURN_SECRET",
  "TURN_USERNAME",
  "TURN_CREDENTIAL",
] as const;

const urls = "turn:turn.example.com";

describe("generateTurnConfig", function () {
  const original = new Map<string, string | undefined>();

  const setEnv = (env: Partial<Record<(typeof VARS)[number], string>>) => {
    for (const name of VARS) {
      const value = env[name];
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
  };

  before(function () {
    for (const name of VARS) {
      original.set(name, process.env[name]);
    }
  });

  after(function () {
    setEnv(Object.fromEntries(original));
  });

  const assertGenerated = (secret: string) => {
    const config = generateTurnConfig();
    assert.isDefined(config);
    assert.equal(config.urls, urls);
    assert.match(config.username, /^\d+:\w+$/);
    const expiry = Number.parseInt(config.username, 10);
    assert.isAbove(expiry, Date.now() / 1000);
    assert.equal(
      config.credential,
      crypto
        .createHmac("sha1", secret)
        .update(config.username)
        .digest("base64"),
    );
  };

  it("generates credentials from the shared secret", function () {
    setEnv({ TURN_SERVER: urls, TURN_SECRET: "secret" });
    assertGenerated("secret");
  });

  it("prefers the shared secret over fixed credentials", function () {
    setEnv({
      TURN_SERVER: urls,
      TURN_SECRET: "secret",
      TURN_USERNAME: "user",
      TURN_CREDENTIAL: "password",
    });
    assertGenerated("secret");
  });

  it("uses fixed credentials if there is no shared secret", function () {
    setEnv({
      TURN_SERVER: urls,
      TURN_USERNAME: "user",
      TURN_CREDENTIAL: "password",
    });
    assert.deepEqual(generateTurnConfig(), {
      urls,
      username: "user",
      credential: "password",
    });
  });

  it("returns nothing if the configuration is incomplete", function () {
    setEnv({ TURN_SERVER: urls });
    assert.isUndefined(generateTurnConfig());

    setEnv({ TURN_SERVER: urls, TURN_USERNAME: "user" });
    assert.isUndefined(generateTurnConfig());

    setEnv({ TURN_SERVER: urls, TURN_CREDENTIAL: "password" });
    assert.isUndefined(generateTurnConfig());

    setEnv({
      TURN_SECRET: "secret",
      TURN_USERNAME: "user",
      TURN_CREDENTIAL: "password",
    });
    assert.isUndefined(generateTurnConfig());
  });
});
