import { Accounts } from "meteor/accounts-base";
import type { Meteor } from "meteor/meteor";
import express from "express";
import z from "zod";
import MeteorUsers from "../../../lib/models/MeteorUsers";
import { primaryEmail } from "../../../lib/models/User";
import { loggedIn } from "../../access";
import validatedHandler from "../validatedHandler";

const users = express.Router();

async function findUserByEmail(
  email: string,
): Promise<Meteor.User | undefined> {
  // We have two ways of finding a user: either by the email address
  // they registered with, or by the Google account they've
  // linked. Try both.

  return (
    (await Accounts.findUserByEmail(email)) ??
    (await MeteorUsers.findOneAsync({ googleAccount: email }))
  );
}

// You are active if you've logged in in the last year
const ACTIVE_THRESHOLD = 365 * 24 * 60 * 60 * 1000;

const renderUser = function renderUser(user: Meteor.User) {
  const active =
    user.lastLogin && Date.now() - user.lastLogin.getTime() < ACTIVE_THRESHOLD;

  return {
    _id: user._id,
    primaryEmail: primaryEmail(user),
    googleAccount: user.googleAccount,
    active,
  };
};

users.get(
  "/:email",
  validatedHandler("GET /users/:email", {
    params: z.strictObject({ email: z.string() }),
    access: loggedIn,
    async run({ params: { email } }, _, res) {
      const user = await findUserByEmail(email);
      if (!user) {
        res.sendStatus(404);
        return;
      }

      res.json(renderUser(user));
    },
  }),
);

export default users;
