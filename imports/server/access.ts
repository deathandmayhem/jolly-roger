import { Meteor } from "meteor/meteor";
import Documents from "../lib/models/Documents";
import Hunts from "../lib/models/Hunts";
import MeteorUsers from "../lib/models/MeteorUsers";
import Puzzles from "../lib/models/Puzzles";
import {
  checkAdmin,
  checkUserHasPermissionForAction,
  userIsInHunt,
  userMayUpdateHunt,
} from "../lib/permission_stubs";
import type { ConfigurableAction } from "../lib/permissions";

// Decides whether a user may make a request. Throws a Meteor.Error to refuse,
// and otherwise returns whatever it loaded along the way for `run` to use.
export type Access<Args extends unknown[], Context> = (
  user: Meteor.User | undefined,
  ...args: Args
) => Context | Promise<Context>;

export async function findRequestUser(
  userId: string | null | undefined,
): Promise<Meteor.User | undefined> {
  const user = userId ? await MeteorUsers.findOneAsync(userId) : undefined;
  return user;
}

export function loggedIn(user: Meteor.User | undefined) {
  if (!user) {
    throw new Meteor.Error(401, "Not logged in");
  }
  return { user };
}

export function admin(maybeUser: Meteor.User | undefined) {
  const { user } = loggedIn(maybeUser);
  checkAdmin(user);
  return { user };
}

export function huntMember(
  maybeUser: Meteor.User | undefined,
  { huntId }: { huntId: string },
) {
  const { user } = loggedIn(maybeUser);
  if (!userIsInHunt(user, huntId)) {
    throw new Meteor.Error(403, `You are not a member of hunt ${huntId}`);
  }
  return { user };
}

export async function puzzleMember(
  maybeUser: Meteor.User | undefined,
  { puzzleId }: { puzzleId: string },
) {
  const { user } = loggedIn(maybeUser);
  const puzzle = await Puzzles.findOneAsync(puzzleId);
  if (!puzzle) {
    throw new Meteor.Error(404, `Puzzle ${puzzleId} not found`);
  }
  huntMember(user, { huntId: puzzle.hunt });
  return { user, puzzle };
}

// Hunt members can still open the pages of deleted puzzles
export async function puzzleMemberAllowingDeleted(
  maybeUser: Meteor.User | undefined,
  { puzzleId }: { puzzleId: string },
) {
  const { user } = loggedIn(maybeUser);
  const puzzle = await Puzzles.findOneAllowingDeletedAsync(puzzleId);
  if (!puzzle) {
    throw new Meteor.Error(404, `Puzzle ${puzzleId} not found`);
  }
  huntMember(user, { huntId: puzzle.hunt });
  return { user, puzzle };
}

export async function documentMember(
  maybeUser: Meteor.User | undefined,
  { documentId }: { documentId: string },
) {
  const { user } = loggedIn(maybeUser);
  const document = await Documents.findOneAsync(documentId);
  if (!document) {
    throw new Meteor.Error(404, `Document ${documentId} not found`);
  }
  huntMember(user, { huntId: document.hunt });
  return { user, document };
}

export function huntAction(action: ConfigurableAction) {
  return async (
    maybeUser: Meteor.User | undefined,
    { huntId }: { huntId: string },
  ) => {
    const { user } = loggedIn(maybeUser);
    const hunt = await Hunts.findOneAsync(huntId);
    if (!hunt) {
      throw new Meteor.Error(404, "Unknown hunt");
    }
    checkUserHasPermissionForAction(user, hunt, action);
    return { user, hunt };
  };
}

export async function huntOwner(
  maybeUser: Meteor.User | undefined,
  { huntId }: { huntId: string },
) {
  const { user } = loggedIn(maybeUser);
  const hunt = await Hunts.findOneAsync(huntId);
  if (!hunt) {
    throw new Meteor.Error(404, "Unknown hunt");
  }
  if (!userMayUpdateHunt(user, hunt)) {
    throw new Meteor.Error(
      401,
      `User ${user._id} may not modify hunt ${huntId}`,
    );
  }
  return { user, hunt };
}
