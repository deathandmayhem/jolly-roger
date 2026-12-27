import { check, Match } from "meteor/check";
import { Meteor } from "meteor/meteor";
import Bugsnag from "@bugsnag/js";
import type z from "zod";
import { ZodError } from "zod";
import type TypedMethod from "../../methods/TypedMethod";
import { severityFor, stringifyMethodArgs } from "../../methods/TypedMethod";
import type { Access } from "../access";
import { findRequestUser } from "../access";
import assertStrictSchema from "../assertStrictSchema";

export default function defineMethod<
  Args extends z.ZodTuple,
  Return extends z.ZodType,
  Context,
>(
  method: TypedMethod<Args, Return>,
  {
    access,
    run,
  }: {
    access?: Access<z.output<Args>, Context>;
    run: (
      this: Meteor.MethodThisType,
      ...args: [...z.output<Args>, Context]
    ) => z.input<Return> | Promise<z.input<Return>>;
  },
) {
  assertStrictSchema(method.args, `Method ${method.name}`);

  Meteor.methods({
    async [method.name](this: Meteor.MethodThisType, ...args: unknown[]) {
      // Silence audit-argument-checks; we'll do our own validation below.
      check(args, [Match.Any]);

      try {
        const validatedArgs = await method.args
          .parseAsync(args)
          .catch((error: unknown) => {
            // Attach a sanitized error to get serialized over DDP, but keep the
            // original error for server-side reporting.
            if (error instanceof ZodError) {
              (
                error as ZodError & { sanitizedError?: Meteor.Error }
              ).sanitizedError = new Meteor.Error(
                400,
                `Invalid arguments to method ${method.name}`,
              );
            }
            throw error;
          });
        const context = (
          access
            ? await access(await findRequestUser(this.userId), ...validatedArgs)
            : undefined
        ) as Context;
        const result = await run.call(this, ...validatedArgs, context);
        // (Don't sanitize - a badly formatted return value is a server bug)
        return await method.return.parseAsync(result);
      } catch (error) {
        if (error instanceof Error && Bugsnag.isStarted()) {
          const severity = severityFor((error as any).sanitizedError ?? error);
          Bugsnag.notify(error, (event) => {
            event.context = method.name;
            event.severity = severity;
            event.addMetadata("method", {
              arguments: stringifyMethodArgs(args),
            });
          });
        }
        throw error;
      }
    },
  });
}
