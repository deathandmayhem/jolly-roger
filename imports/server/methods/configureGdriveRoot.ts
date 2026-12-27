import Settings from "../../lib/models/Settings";
import configureGdriveRoot from "../../methods/configureGdriveRoot";
import { admin } from "../access";
import defineMethod from "./defineMethod";

defineMethod(configureGdriveRoot, {
  access: admin,
  async run({ root }) {
    if (root) {
      await Settings.upsertAsync(
        { name: "gdrive.root" },
        { $set: { value: { id: root } } },
      );
    } else {
      await Settings.removeAsync({ name: "gdrive.root" });
    }
  },
});
