import { check, Match } from "meteor/check";
import type { Subscription } from "meteor/meteor";
import { Meteor } from "meteor/meteor";
import type { Mongo } from "meteor/mongo";
import Bugsnag from "@bugsnag/js";
import type z from "zod";
import { ZodError } from "zod";
import Logger from "../../Logger";
import type TypedPublication from "../../lib/publications/TypedPublication";
import type { PublicationName } from "../../lib/publications/TypedPublication";
import { severityFor } from "../../methods/TypedMethod";
import type { Access } from "../access";
import { findRequestUser } from "../access";
import assertStrictSchema from "../assertStrictSchema";

type TypedPublicationReturn =
  | undefined
  | Mongo.Cursor<any>
  | Mongo.Cursor<any>[]
  | Promise<undefined | Mongo.Cursor<any> | Mongo.Cursor<any>[]>;

export default function definePublication<
  Args extends z.ZodTuple,
  Name extends PublicationName<Args>,
  Context,
>(
  publication: TypedPublication<Args, Name>,
  {
    access,
    hasSideEffects = false,
    run,
  }: {
    access?: Access<z.output<Args>, Context>;
    // Set this if subscribing does something on the server, like joining a call,
    // so that clients get an error if `access` refuses
    hasSideEffects?: boolean;
    run: (
      this: Subscription,
      ...args: [...z.output<Args>, Context]
    ) => TypedPublicationReturn | Promise<TypedPublicationReturn>;
  },
): void {
  assertStrictSchema(
    publication.args,
    publication.name === null
      ? "Default publication"
      : `Publication ${publication.name}`,
  );

  Meteor.publish(publication.name, async function (...args: unknown[]) {
    // Silence audit-argument-checks; we'll do our own validation below.
    check(args, [Match.Any]);

    try {
      const validatedArgs = await publication.args
        .parseAsync(args)
        .catch((error: unknown) => {
          // Attach a sanitized error to get serialized over DDP, but keep the
          // original error for server-side reporting.
          if (error instanceof ZodError) {
            (
              error as ZodError & { sanitizedError?: Meteor.Error }
            ).sanitizedError = new Meteor.Error(
              400,
              `Invalid arguments to publication ${publication.name}`,
            );
          }
          throw error;
        });

      let context = undefined as Context;
      if (access) {
        const user = await findRequestUser(this.userId);
        try {
          context = await access(user, ...validatedArgs);
        } catch (error) {
          // Clients see a refused query as an empty one
          if (error instanceof Meteor.Error && !hasSideEffects) {
            return [];
          }
          throw error;
        }
      }

      return await run.call(this, ...validatedArgs, context);
    } catch (error) {
      Logger.info("Error in publication", {
        name: publication.name,
        user: this.userId,
        arguments: args,
        error: error instanceof Error ? error.message : error,
      });
      // Logging out reruns subscriptions before the client can stop them, so we
      // expect some refusals
      if (
        error instanceof Error &&
        severityFor(error) === "error" &&
        Bugsnag.isStarted()
      ) {
        Bugsnag.notify(error, (event) => {
          event.context = publication.name ?? "default publication";
        });
      }
      throw error;
    }
  });
}
