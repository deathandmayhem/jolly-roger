import { Meteor } from "meteor/meteor";
import { ServiceConfiguration } from "meteor/service-configuration";
import Logger from "../../Logger";
import configureGoogleOAuthClient from "../../methods/configureGoogleOAuthClient";
import { admin } from "../access";
import defineMethod from "./defineMethod";

defineMethod(configureGoogleOAuthClient, {
  access: admin,
  async run({ clientId, secret }) {
    if (!!clientId !== !!secret) {
      throw new Meteor.Error(
        400,
        "Must provide either both client ID and secret or neither",
      );
    }

    Logger.info("Configuring google oauth client", { clientId });

    if (clientId) {
      await ServiceConfiguration.configurations.upsertAsync(
        { service: "google" },
        {
          $set: {
            clientId,
            secret,
            loginStyle: "popup",
          },
        },
      );
    } else {
      await ServiceConfiguration.configurations.removeAsync({
        service: "google",
      });
    }
  },
});
