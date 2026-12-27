import bodyParser from "body-parser";
import express from "express";
import z from "zod";
import type { HuntType } from "../../../lib/models/Hunts";
import Hunts from "../../../lib/models/Hunts";
import type { TagType } from "../../../lib/models/Tags";
import Tags from "../../../lib/models/Tags";
import { CreatePuzzleArgs } from "../../../methods/createPuzzle";
import { huntAction, huntMember, loggedIn } from "../../access";
import addPuzzle from "../../addPuzzle";
import validatedHandler from "../validatedHandler";

const hunts = express.Router();
hunts.use(bodyParser.json());

const HuntParams = z.strictObject({ huntId: z.string() });

// GET /hunts - list all hunts
hunts.get(
  "/",
  validatedHandler("GET /hunts", {
    params: z.strictObject({}),
    access: loggedIn,
    async run(_, { user }, res) {
      const userHunts = await Hunts.find(
        { _id: { $in: user.hunts ?? [] } },
        { sort: { createdAt: -1 } },
      ).mapAsync((hunt) => renderHunt(hunt));
      res.json({
        hunts: userHunts,
      });
    },
  }),
);

// GET /hunts/:huntId/tags - list tags for a hunt
hunts.get(
  "/:huntId/tags",
  validatedHandler("GET /hunts/:huntId/tags", {
    params: HuntParams,
    access: huntMember,
    async run({ params: { huntId } }, _, res) {
      const huntTags = Tags.find({ hunt: huntId });
      res.json({
        tags: await huntTags.mapAsync((tag: TagType) => tag.name),
      });
    },
  }),
);

// POST /hunts/:huntId/puzzles - create a new puzzle
hunts.post(
  "/:huntId/puzzles",
  validatedHandler("POST /hunts/:huntId/puzzles", {
    params: HuntParams,
    body: CreatePuzzleArgs.omit({ huntId: true }),
    access: huntAction("editPuzzles"),
    async run({ params: { huntId }, body }, _, res) {
      const id = await addPuzzle({ ...body, huntId });
      res.json({
        id,
      });
    },
  }),
);

const renderHunt = function renderHunt(hunt: HuntType) {
  return {
    _id: hunt._id,
    name: hunt.name,
  };
};

export default hunts;
