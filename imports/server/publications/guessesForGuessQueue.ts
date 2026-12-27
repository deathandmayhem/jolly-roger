import Guesses from "../../lib/models/Guesses";
import Hunts from "../../lib/models/Hunts";
import MeteorUsers from "../../lib/models/MeteorUsers";
import Puzzles from "../../lib/models/Puzzles";
import guessesForGuessQueue from "../../lib/publications/guessesForGuessQueue";
import { huntMember } from "../access";
import publishJoinedQuery from "../publishJoinedQuery";
import definePublication from "./definePublication";

definePublication(guessesForGuessQueue, {
  access: huntMember,
  async run({ huntId }) {
    await publishJoinedQuery(
      this,
      {
        model: Guesses,
        foreignKeys: [
          {
            field: "puzzle",
            join: {
              model: Puzzles,
            },
          },
          {
            field: "hunt",
            join: {
              model: Hunts,
            },
          },
          {
            field: "createdBy",
            join: {
              model: MeteorUsers,
              projection: { displayName: 1 },
            },
          },
        ],
      },
      { hunt: huntId },
    );

    this.ready();
    return undefined;
  },
});
