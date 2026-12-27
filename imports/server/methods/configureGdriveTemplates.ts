import Settings from "../../lib/models/Settings";
import configureGdriveTemplates from "../../methods/configureGdriveTemplates";
import { admin } from "../access";
import defineMethod from "./defineMethod";

defineMethod(configureGdriveTemplates, {
  access: admin,
  async run({ spreadsheetTemplate, documentTemplate }) {
    // In an ideal world, maybe we'd verify that the document IDs we were given
    // are actually like valid documents that we can reach or something.
    if (spreadsheetTemplate) {
      await Settings.upsertAsync(
        { name: "gdrive.template.spreadsheet" },
        { $set: { value: { id: spreadsheetTemplate } } },
      );
    } else {
      await Settings.removeAsync({ name: "gdrive.template.spreadsheet" });
    }

    if (documentTemplate) {
      await Settings.upsertAsync(
        { name: "gdrive.template.document" },
        { $set: { value: { id: documentTemplate } } },
      );
    } else {
      await Settings.removeAsync({ name: "gdrive.template.document" });
    }
  },
});
