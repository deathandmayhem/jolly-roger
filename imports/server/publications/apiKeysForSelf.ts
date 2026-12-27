import APIKeys from "../../lib/models/APIKeys";
import apiKeysForSelf from "../../lib/publications/apiKeysForSelf";
import { loggedIn } from "../access";
import definePublication from "./definePublication";

definePublication(apiKeysForSelf, {
  access: loggedIn,
  run({ user }) {
    return APIKeys.find({ user: user._id });
  },
});
