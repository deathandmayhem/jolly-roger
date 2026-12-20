import Hunts from "../../lib/models/Hunts";
import MeteorUsers from "../../lib/models/MeteorUsers";
import { addUserToRoles } from "../../lib/permission_stubs";
import Migrations from "./Migrations";

Migrations.add({
  version: 54,
  name: "Backfill hunt_owner and operator roles on creators of Hunts",
  async up() {
    for await (const hunt of Hunts.findAllowingDeleted({})) {
      if (hunt.createdBy) {
        const creator = await MeteorUsers.findOneAsync(hunt.createdBy);
        if (creator) {
          await addUserToRoles(hunt.createdBy, hunt._id, [
            "hunt_owner",
            "operator",
          ]);
        }
      }
    }
  },
});
