import { Meteor } from "meteor/meteor";
import { Random } from "meteor/random";
import Logger from "../Logger";
import UploadTokens from "./models/UploadTokens";

// Clean up upload tokens that didn't get used within a minute
async function cleanupUploadTokens() {
  const oldestValidTime = new Date(Date.now() - 60 * 1000);
  await UploadTokens.removeAsync({ createdAt: { $lt: oldestValidTime } });
}
function periodic() {
  Meteor.setTimeout(periodic, 15000 + 15000 * Random.fraction());
  cleanupUploadTokens().catch((error) => {
    Logger.error("Error cleaning up upload tokens", { error });
  });
}
Meteor.startup(() => periodic());
