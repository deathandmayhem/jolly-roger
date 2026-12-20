import { Meteor } from "meteor/meteor";
import type { z } from "zod";
import isAdmin, { GLOBAL_SCOPE } from "./isAdmin";
import type { HuntType } from "./models/Hunts";
import MeteorUsers from "./models/MeteorUsers";
import type { User } from "./models/User";
import type {
  ConfigurableAction,
  ConfiguredPermissionLevel,
  CustomPermissionsType,
  DefinedRole,
  EffectivePermissionLevel,
} from "./permissions";
import type { Selector } from "./typedModel/Model";

// The default required permission level to perform particular actions within a hunt.
export const DEFAULT_PERMISSION_LEVELS: CustomPermissionsType = {
  inviteUsers: "operator",
  bulkInviteUsers: "operator",
  manageOperators: "operator",
  manageInvitationLink: "operator",
  editPuzzles: "operator",
  deletePuzzles: "operator",
  operateGuessQueue: "operator",
  sendAnnouncements: "operator",
  purgeHunt: "hunt_owner",
};

export function userHasAssignedRoleForHunt(
  user: Pick<Meteor.User, "roles">,
  huntId: string,
  role: DefinedRole,
): boolean {
  const roles = user.roles?.[huntId];
  return roles?.includes(role) ?? false;
}

export function userIsInHunt(
  user: Pick<Meteor.User, "hunts">,
  huntId: string,
): boolean {
  return user.hunts?.includes(huntId) ?? false;
}

export function requiredPermissionForAction(
  hunt: Pick<HuntType, "customPermissions">,
  action: ConfigurableAction,
): ConfiguredPermissionLevel {
  return (hunt.customPermissions ?? DEFAULT_PERMISSION_LEVELS)[action];
}

function effectivePermissionLevelForHunt(
  user: Pick<Meteor.User, "hunts" | "roles">,
  huntId: string,
): EffectivePermissionLevel {
  if (isAdmin(user)) {
    return "admin";
  } else if (!userIsInHunt(user, huntId)) {
    // Fail closed if roles outlive membership.
    return "none";
  } else if (userHasAssignedRoleForHunt(user, huntId, "hunt_owner")) {
    return "hunt_owner";
  } else if (userHasAssignedRoleForHunt(user, huntId, "operator")) {
    return "operator";
  } else {
    return "member";
  }
}

function effectivePermissionCoversRequiredPermission(
  effectiveLevel: EffectivePermissionLevel,
  requiredLevel: ConfiguredPermissionLevel,
): boolean {
  switch (requiredLevel) {
    case "hunt_owner":
      return effectiveLevel === "admin" || effectiveLevel === "hunt_owner";
    case "operator":
      return (
        effectiveLevel === "admin" ||
        effectiveLevel === "hunt_owner" ||
        effectiveLevel === "operator"
      );
    case "member":
      return (
        effectiveLevel === "admin" ||
        effectiveLevel === "hunt_owner" ||
        effectiveLevel === "operator" ||
        effectiveLevel === "member"
      );
    default:
      requiredLevel satisfies never;
      return false;
  }
}

export function userHasEffectiveRoleForHunt(
  user: Pick<Meteor.User, "hunts" | "roles">,
  huntId: string,
  level: ConfiguredPermissionLevel,
): boolean {
  return effectivePermissionCoversRequiredPermission(
    effectivePermissionLevelForHunt(user, huntId),
    level,
  );
}

// This function is intended to be a convenient one-liner to call from method implementations
// to ensure that we perform the appropriate checks for the action and also explain the error
// along with the required permission level to perform the action.
export function checkUserHasPermissionForAction(
  user: Pick<Meteor.User, "hunts" | "roles"> | null | undefined,
  hunt: Pick<HuntType, "_id" | "customPermissions"> | null | undefined,
  action: ConfigurableAction,
) {
  if (!user) {
    throw new Meteor.Error(
      401,
      `Logged-out user may not perform action ${action}`,
    );
  }
  if (!hunt) {
    throw new Meteor.Error(404, "No such hunt");
  }

  const required = requiredPermissionForAction(hunt, action);
  const effective = effectivePermissionLevelForHunt(user, hunt._id);
  if (!effectivePermissionCoversRequiredPermission(effective, required)) {
    throw new Meteor.Error(
      401,
      `Action ${action} on hunt ${hunt._id} requires "${required}" privilege but you only have "${effective}" privilege`,
    );
  }
}

// This function is intended to be used conveniently in contexts where we want
// to know if a user may take an action so we can show UI for it or not.
export function userHasPermissionForAction(
  user: Pick<Meteor.User, "hunts" | "roles"> | null | undefined,
  hunt: Pick<HuntType, "_id" | "customPermissions"> | null | undefined,
  action: ConfigurableAction,
): boolean {
  if (!user || !hunt) {
    return false;
  }
  const required = requiredPermissionForAction(hunt, action);
  const effective = effectivePermissionLevelForHunt(user, hunt._id);
  return effectivePermissionCoversRequiredPermission(effective, required);
}

export function listAllRolesForHunt(
  user: Pick<Meteor.User, "roles"> | null | undefined,
  hunt: Pick<HuntType, "_id"> | null | undefined,
): string[] {
  if (!user?.roles || !hunt) {
    return [];
  }

  return [...(user.roles[GLOBAL_SCOPE] ?? []), ...(user.roles[hunt._id] ?? [])];
}

export function huntsUserIsOperatorFor(
  user: Pick<Meteor.User, "roles"> | null | undefined,
): Set<string> {
  if (!user?.roles) {
    return new Set();
  }

  return Object.entries(user.roles)
    .filter(
      ([huntId, roles]) =>
        huntId !== GLOBAL_SCOPE && roles?.includes("operator"),
    )
    .reduce((acc, [huntId]) => {
      acc.add(huntId);
      return acc;
    }, new Set<string>());
}

export function queryOperatorsForHunt(
  hunt: Pick<HuntType, "_id">,
): Selector<z.output<typeof User>> {
  return {
    hunts: hunt._id,
    [`roles.${hunt._id}`]: "operator",
  };
}

export function userMaySeeUserInfoForHunt(
  user: Pick<Meteor.User, "hunts" | "roles"> | null | undefined,
  huntId: string,
): boolean {
  if (!user) {
    return false;
  }

  return userHasEffectiveRoleForHunt(user, huntId, "operator");
}

export function checkAdmin(
  user: Pick<Meteor.User, "roles"> | null | undefined,
) {
  if (!isAdmin(user)) {
    throw new Meteor.Error(401, "Must be admin");
  }
}

export function userMayUseDiscordBotAPIs(
  user: Pick<Meteor.User, "roles"> | null | undefined,
): boolean {
  return isAdmin(user);
}

export function userMayConfigureGdrive(
  user: Pick<Meteor.User, "roles"> | null | undefined,
): boolean {
  return isAdmin(user);
}

export function userMayConfigureGoogleOAuth(
  user: Pick<Meteor.User, "roles"> | null | undefined,
): boolean {
  return isAdmin(user);
}

export function userMayConfigureAWS(
  user: Pick<Meteor.User, "roles"> | null | undefined,
): boolean {
  return isAdmin(user);
}

export function userMayConfigureDiscordOAuth(
  user: Pick<Meteor.User, "roles"> | null | undefined,
): boolean {
  return isAdmin(user);
}

export function userMayConfigureDiscordBot(
  user: Pick<Meteor.User, "roles"> | null | undefined,
): boolean {
  return isAdmin(user);
}

export function userMayConfigureEmailBranding(
  user: Pick<Meteor.User, "roles"> | null | undefined,
): boolean {
  return isAdmin(user);
}

export function userMayConfigureServerLanguage(
  user: Pick<Meteor.User, "roles"> | null | undefined,
): boolean {
  return isAdmin(user);
}

export function userMayConfigureTeamName(
  user: Pick<Meteor.User, "roles"> | null | undefined,
): boolean {
  return isAdmin(user);
}

export function userMayConfigureAssets(
  user: Pick<Meteor.User, "roles"> | null | undefined,
): boolean {
  return isAdmin(user);
}

export function userMayWritePuzzlesForAnyHunt(
  user: Pick<Meteor.User, "hunts" | "roles"> | null | undefined,
  allHunts: Pick<HuntType, "_id" | "customPermissions">[],
): boolean {
  if (!user) {
    return false;
  }
  return (
    isAdmin(user) ||
    allHunts.some((hunt) =>
      userHasPermissionForAction(user, hunt, "editPuzzles"),
    )
  );
}

export function userMayCreateHunt(
  user: Pick<Meteor.User, "roles"> | null | undefined,
): boolean {
  return isAdmin(user);
}

export function userMayUpdateHunt(
  user: Pick<Meteor.User, "hunts" | "roles"> | null | undefined,
  hunt: Pick<HuntType, "_id"> | null | undefined,
): boolean {
  if (!user || !hunt) {
    return false;
  }
  return userHasEffectiveRoleForHunt(user, hunt._id, "hunt_owner");
}

// Hunt roles behave as a tri-state: every hunt owner also holds the operator
// role, so that anything checking for operators includes them.
export function huntRoleForUser(
  user: Pick<Meteor.User, "roles">,
  huntId: string,
): ConfiguredPermissionLevel {
  if (userHasAssignedRoleForHunt(user, huntId, "hunt_owner")) {
    return "hunt_owner";
  } else if (userHasAssignedRoleForHunt(user, huntId, "operator")) {
    return "operator";
  } else {
    return "member";
  }
}

export const ROLES_FOR_HUNT_ROLE: Record<
  ConfiguredPermissionLevel,
  DefinedRole[]
> = {
  hunt_owner: ["hunt_owner", "operator"],
  operator: ["operator"],
  member: [],
};

// The hunt roles that `actor` may give `target`, including their current one.
// Empty if `actor` may not change `target`'s role at all.
export function huntRolesUserMayAssign(
  actor: Pick<Meteor.User, "_id" | "hunts" | "roles"> | null | undefined,
  hunt: Pick<HuntType, "_id" | "customPermissions"> | null | undefined,
  target: Pick<Meteor.User, "_id" | "hunts" | "roles">,
): ConfiguredPermissionLevel[] {
  if (!actor || !hunt) {
    return [];
  }
  if (actor._id === target._id || !userIsInHunt(target, hunt._id)) {
    return [];
  }

  // Unlike operators, hunt owners can only be managed by other hunt owners (or
  // admins), since they can reconfigure every other permission.
  if (userHasEffectiveRoleForHunt(actor, hunt._id, "hunt_owner")) {
    return ["hunt_owner", "operator", "member"];
  }
  if (
    userHasPermissionForAction(actor, hunt, "manageOperators") &&
    huntRoleForUser(target, hunt._id) !== "hunt_owner"
  ) {
    return ["operator", "member"];
  }
  return [];
}

export function userMayJoinCallsForHunt(
  user: Pick<Meteor.User, "roles" | "hunts"> | null | undefined,
  huntId: string,
): boolean {
  if (!user) {
    return false;
  }

  return isAdmin(user) || userIsInHunt(user, huntId);
}

export async function addUserToRole(
  userId: string,
  scope: string,
  role: string,
) {
  await MeteorUsers.updateAsync(
    {
      _id: userId,
    },
    {
      $addToSet: {
        [`roles.${scope}`]: {
          $each: [role],
        },
      },
    },
  );
}

export async function addUserToRoles(
  userId: string,
  scope: string,
  roles: string[],
) {
  await MeteorUsers.updateAsync(
    {
      _id: userId,
    },
    {
      $addToSet: {
        [`roles.${scope}`]: {
          $each: roles,
        },
      },
    },
  );
}

export async function removeUserFromRole(
  userId: string,
  scope: string,
  role: string,
) {
  await MeteorUsers.updateAsync(
    {
      _id: userId,
    },
    {
      $pullAll: {
        [`roles.${scope}`]: [role],
      },
    },
  );
}

export async function removeUserFromRoles(
  userId: string,
  scope: string,
  roles: string[],
) {
  await MeteorUsers.updateAsync(
    {
      _id: userId,
    },
    {
      $pullAll: {
        [`roles.${scope}`]: roles,
      },
    },
  );
}
