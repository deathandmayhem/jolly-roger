import MeteorUsers from "../lib/models/MeteorUsers";
import Puzzles from "../lib/models/Puzzles";
import { userIsInHunt } from "../lib/permission_stubs";

export default async function findPuzzleForMember(
  userId: string,
  puzzleId: string,
) {
  // Hunt members can still open the pages of deleted puzzles
  const puzzle = await Puzzles.findOneAllowingDeletedAsync(puzzleId);
  const user = await MeteorUsers.findOneAsync(userId);
  if (!puzzle || !user || !userIsInHunt(user, puzzle.hunt)) {
    return undefined;
  }
  return puzzle;
}
