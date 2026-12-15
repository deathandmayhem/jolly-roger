import { assert } from "chai";
import { GLOBAL_SCOPE } from "../../../../imports/lib/isAdmin";
import {
  DEFAULT_PERMISSION_LEVELS,
  userMayWritePuzzlesForAnyHunt,
} from "../../../../imports/lib/permission_stubs";

describe("permission_stubs", function () {
  describe("userMayWritePuzzlesForAnyHunt", function () {
    const defaultHunts = [{ _id: "hunt-1" }, { _id: "hunt-2" }];

    it("returns false for null or undefined user", function () {
      assert.isFalse(userMayWritePuzzlesForAnyHunt(null, defaultHunts));
      assert.isFalse(userMayWritePuzzlesForAnyHunt(undefined, defaultHunts));
    });

    it("returns false when user has no roles or only non-operator roles", function () {
      assert.isFalse(
        userMayWritePuzzlesForAnyHunt({ roles: {} }, defaultHunts),
      );
      assert.isFalse(
        userMayWritePuzzlesForAnyHunt(
          {
            hunts: ["hunt-1", "hunt-2"],
            roles: {
              "hunt-1": ["hunter"],
              "hunt-2": ["member"],
            },
          },
          defaultHunts,
        ),
      );
    });

    it("returns true for global admin", function () {
      assert.isTrue(
        userMayWritePuzzlesForAnyHunt(
          {
            roles: {
              [GLOBAL_SCOPE]: ["admin"],
            },
          },
          [],
        ),
      );
    });

    it("returns true when user is an operator for at least one hunt", function () {
      assert.isTrue(
        userMayWritePuzzlesForAnyHunt(
          {
            hunts: ["hunt-1"],
            roles: {
              "hunt-1": ["operator"],
            },
          },
          defaultHunts,
        ),
      );
      assert.isTrue(
        userMayWritePuzzlesForAnyHunt(
          {
            hunts: ["hunt-1", "hunt-2"],
            roles: {
              "hunt-1": ["hunter"],
              "hunt-2": ["operator"],
            },
          },
          defaultHunts,
        ),
      );
    });

    it("returns true when user is a hunt owner for at least one hunt", function () {
      assert.isTrue(
        userMayWritePuzzlesForAnyHunt(
          {
            hunts: ["hunt-1"],
            roles: {
              "hunt-1": ["hunt_owner"],
            },
          },
          defaultHunts,
        ),
      );
    });

    it("ignores roles in hunts the user isn't a member of", function () {
      assert.isFalse(
        userMayWritePuzzlesForAnyHunt(
          {
            hunts: [],
            roles: {
              "hunt-1": ["hunt_owner", "operator"],
            },
          },
          defaultHunts,
        ),
      );
    });

    it("respects hunts' custom permissions", function () {
      const membersMayEdit = {
        _id: "hunt-1",
        customPermissions: {
          ...DEFAULT_PERMISSION_LEVELS,
          editPuzzles: "member" as const,
        },
      };
      const ownersMayEdit = {
        _id: "hunt-2",
        customPermissions: {
          ...DEFAULT_PERMISSION_LEVELS,
          editPuzzles: "hunt_owner" as const,
        },
      };

      assert.isTrue(
        userMayWritePuzzlesForAnyHunt({ hunts: ["hunt-1"], roles: {} }, [
          membersMayEdit,
        ]),
      );
      assert.isFalse(
        userMayWritePuzzlesForAnyHunt({ hunts: ["hunt-2"], roles: {} }, [
          membersMayEdit,
          ownersMayEdit,
        ]),
      );
      assert.isFalse(
        userMayWritePuzzlesForAnyHunt(
          {
            hunts: ["hunt-2"],
            roles: { "hunt-2": ["operator"] },
          },
          [ownersMayEdit],
        ),
      );
    });
  });
});
