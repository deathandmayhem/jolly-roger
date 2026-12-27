import { Meteor } from "meteor/meteor";
import { ServiceConfiguration } from "meteor/service-configuration";
import Logger from "../../Logger";
import { API_BASE } from "../../lib/discord";
import configureDiscordOAuthClient from "../../methods/configureDiscordOAuthClient";
import { admin } from "../access";
import defineMethod from "./defineMethod";

defineMethod(configureDiscordOAuthClient, {
  access: admin,
  async run({ clientId, clientSecret }) {
    if (!clientId && !clientSecret) {
      Logger.info("Disabling discord oauth client");
      await ServiceConfiguration.configurations.removeAsync({
        service: "discord",
      });
      return;
    }

    Logger.info("Configuring discord oauth client", { clientId });

    // Test the client id/secret.
    const resp = await fetch(`${API_BASE}/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${clientId}:${clientSecret}`,
        ).toString("base64")}`,
      },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        scope: "identify",
      }),
    });

    if (resp.ok) {
      await ServiceConfiguration.configurations.upsertAsync(
        { service: "discord" },
        {
          $set: {
            appId: clientId,
            secret: clientSecret,
            loginStyle: "popup",
          },
        },
      );
    } else {
      const text = await resp.text();
      throw new Meteor.Error(`Discord credential test failed: ${text}`);
    }
  },
});
