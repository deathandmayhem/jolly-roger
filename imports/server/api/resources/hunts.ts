import { check } from "meteor/check";
import { Meteor } from "meteor/meteor";
import bodyParser from "body-parser";
import express from "express";
import z from "zod";
import type { HuntType } from "../../../lib/models/Hunts";
import Hunts from "../../../lib/models/Hunts";
import MeteorUsers from "../../../lib/models/MeteorUsers";
import type { TagType } from "../../../lib/models/Tags";
import Tags from "../../../lib/models/Tags";
import { CreatePuzzleArgs } from "../../../methods/createPuzzle";
import addPuzzle from "../../addPuzzle";
import expressAsyncWrapper from "../../expressAsyncWrapper";
import validatedHandler from "../validatedHandler";

const hunts = express.Router();
hunts.use(bodyParser.json());

const HuntParams = z.strictObject({ huntId: z.string() });

// GET /hunts - list all hunts
hunts.get(
  "/",
  expressAsyncWrapper(async (_, res) => {
    const userId = Meteor.userId();
    check(userId, String);

    const user = await MeteorUsers.findOneAsync({ _id: userId });
    if (!user) {
      // Should never happen if the API key passed authentication.
      res.sendStatus(500);
      return;
    }

    const userHunts = await Hunts.find(
      { _id: { $in: user.hunts ?? [] } },
      { sort: { createdAt: -1 } },
    ).mapAsync((hunt) => renderHunt(hunt));
    res.json({
      hunts: userHunts,
    });
  }),
);

// GET /hunts/:huntId/tags - list tags for a hunt
hunts.get(
  "/:huntId/tags",
  validatedHandler("GET /hunts/:huntId/tags", {
    params: HuntParams,
    async run({ params: { huntId } }, res) {
      const userId = Meteor.userId();
      check(userId, String);

      const user = await MeteorUsers.findOneAsync({ _id: userId });
      if (!user) {
        // Should never happen if the API key passed authentication.
        res.sendStatus(500);
        return;
      }

      if (!user.hunts?.includes(huntId)) {
        res.sendStatus(403);
        return;
      }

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
    async run({ params: { huntId }, body }, res) {
      try {
        const id = await addPuzzle({ ...body, huntId });
        res.json({
          id,
        });
      } catch (error) {
        if (error instanceof Meteor.Error && typeof error.error === "number") {
          res.sendStatus(error.error);
          return;
        }
        throw error;
      }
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
