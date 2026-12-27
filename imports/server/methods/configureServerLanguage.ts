import Settings from "../../lib/models/Settings";
import configureServerLanguage from "../../methods/configureServerLanguage";
import { admin } from "../access";
import defineMethod from "./defineMethod";

defineMethod(configureServerLanguage, {
  access: admin,
  async run({ language }) {
    await Settings.upsertAsync(
      { name: "language" },
      {
        $set: {
          value: {
            language,
          },
        },
      },
    );
  },
});
