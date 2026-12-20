import { assert } from "chai";
import { DEFAULT_PERMISSION_LEVELS } from "../../../../imports/lib/permission_stubs";
import {
  CustomPermissions,
  permissionLevelsAllowedForAction,
} from "../../../../imports/lib/permissions";

describe("permissions", function () {
  describe("CustomPermissions", function () {
    it("accepts the default permission levels", function () {
      assert.isTrue(
        CustomPermissions.safeParse(DEFAULT_PERMISSION_LEVELS).success,
      );
    });

    it("accepts members for unrestricted actions", function () {
      assert.isTrue(
        CustomPermissions.safeParse({
          ...DEFAULT_PERMISSION_LEVELS,
          inviteUsers: "member",
        }).success,
      );
    });

    it("rejects members for restricted actions", function () {
      for (const action of ["manageOperators", "purgeHunt"] as const) {
        assert.isFalse(
          CustomPermissions.safeParse({
            ...DEFAULT_PERMISSION_LEVELS,
            [action]: "member",
          }).success,
          action,
        );
      }
    });

    it("rejects missing and unknown actions", function () {
      const { inviteUsers: _, ...missing } = DEFAULT_PERMISSION_LEVELS;
      assert.isFalse(CustomPermissions.safeParse(missing).success);
      assert.isFalse(
        CustomPermissions.safeParse({
          ...DEFAULT_PERMISSION_LEVELS,
          notAnAction: "operator",
        }).success,
      );
    });
  });

  describe("permissionLevelsAllowedForAction", function () {
    it("excludes members only for restricted actions", function () {
      assert.sameMembers(
        [...permissionLevelsAllowedForAction("manageOperators")],
        ["hunt_owner", "operator"],
      );
      assert.sameMembers(
        [...permissionLevelsAllowedForAction("editPuzzles")],
        ["hunt_owner", "operator", "member"],
      );
    });
  });
});
