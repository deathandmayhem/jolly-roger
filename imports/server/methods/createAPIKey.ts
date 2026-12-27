import { Random } from "meteor/random";
import APIKeys from "../../lib/models/APIKeys";
import createAPIKey from "../../methods/createAPIKey";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(createAPIKey, {
  access: loggedIn,
  async run({ user }) {
    const key = await APIKeys.insertAsync({
      user: user._id,
      key: Random.id(32),
    });

    return key;
  },
});
