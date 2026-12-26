// Used to track which users are viewing each puzzle
//
// So long as the server continues running, it can clean up after
// itself (and does so). But if the server process is killed (or dies
// of more natural causes), its server record will stick around, so we
// garbage collect subscriber records based on the updatedAt of the
// server record.

import { registerPeriodicCleanupHook } from "./garbage-collection";
import Subscribers from "./models/Subscribers";

// Clean up leaked subscribers from dead servers periodically.
async function cleanupHook(deadServer: string) {
  await Subscribers.removeAsync({ server: deadServer });
}
registerPeriodicCleanupHook(cleanupHook);
