import Settings from "../../lib/models/Settings";
import configureEmailBranding from "../../methods/configureEmailBranding";
import { admin } from "../access";
import defineMethod from "./defineMethod";

defineMethod(configureEmailBranding, {
  access: admin,
  async run({ from, enrollSubject, enrollMessage, joinSubject, joinMessage }) {
    const value = {
      from,
      enrollAccountMessageSubjectTemplate: enrollSubject,
      enrollAccountMessageTemplate: enrollMessage,
      existingJoinMessageSubjectTemplate: joinSubject,
      existingJoinMessageTemplate: joinMessage,
    };

    await Settings.upsertAsync(
      { name: "email.branding" },
      {
        $set: {
          name: "email.branding",
          value,
        },
      },
    );
  },
});
