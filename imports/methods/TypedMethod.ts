import { check } from "meteor/check";
import type { EJSONable } from "meteor/ejson";
import { EJSON } from "meteor/ejson";
import { Meteor } from "meteor/meteor";
import Bugsnag from "@bugsnag/js";
import type z from "zod";
import Logger from "../Logger";
import type {
  ValidateEJSONableArgs,
  ValidateEJSONableReturn,
} from "../lib/ValidateEJSONable";
import type { ExactCallArgs } from "../lib/ValidateShape";

type TypedMethodCallback<Return extends z.ZodType> =
  z.output<Return> extends void
    ? (error: Meteor.Error | undefined) => void
    : (
        error: Meteor.Error | undefined,
        result: z.output<Return> | undefined,
      ) => void;

export function stringifyMethodArgs(arg: unknown): string | undefined {
  if (typeof arg !== "object" || !arg) {
    return undefined;
  }
  return JSON.stringify(EJSON.toJSONValue(arg as EJSONable), (_key, value) =>
    typeof value?.$binary === "string"
      ? {
          $binary: `<${Math.floor(
            (value.$binary.replace(/=+$/, "").length * 3) / 4,
          )} bytes>`,
        }
      : value,
  );
}

export const severityFor = (error: unknown) =>
  error instanceof Meteor.Error &&
  typeof error.error === "number" &&
  error.error >= 400 &&
  error.error < 500
    ? "info"
    : "error";

let pendingWarnOnUnloadCalls = 0;

export const shouldWarnOnUnload = () => pendingWarnOnUnloadCalls > 0;

class TypedMethod<Args extends z.ZodTuple, Return extends z.ZodType> {
  name: string;
  args: Args;
  return: Return;
  warnOnUnload: boolean;
  breadcrumbs: boolean;

  constructor(
    name: string,
    args: ValidateEJSONableArgs<Args>,
    returnType: ValidateEJSONableReturn<Return>,
    {
      warnOnUnload = true,
      breadcrumbs = true,
    }: { warnOnUnload?: boolean; breadcrumbs?: boolean } = {},
  ) {
    check(name, String);

    this.name = name;
    this.args = args;
    this.return = returnType;
    this.warnOnUnload = warnOnUnload;
    this.breadcrumbs = breadcrumbs;
  }

  private trackPending(): () => void {
    if (!this.warnOnUnload) {
      return () => {
        /* noop */
      };
    }
    pendingWarnOnUnloadCalls += 1;
    return () => {
      pendingWarnOnUnloadCalls -= 1;
    };
  }

  private breadcrumb(args: unknown[]) {
    if (this.breadcrumbs && Bugsnag.isStarted()) {
      Bugsnag.leaveBreadcrumb(
        "Meteor method call",
        { method: this.name, arguments: stringifyMethodArgs(args) },
        "request",
      );
    }
  }

  private logError(error: unknown, args: unknown[]) {
    Logger[severityFor(error)](`Meteor method call failed: ${this.name}`, {
      error,
      method: this.name,
      arguments: stringifyMethodArgs(args),
    });
  }

  /** @deprecated Use callPromise on the server */
  call<T extends z.input<Args>>(...args: ExactCallArgs<T, z.input<Args>>): void;
  /** @deprecated Use callPromise on the server */
  call<T extends z.input<Args>>(
    ...args: [
      ...ExactCallArgs<T, z.input<Args>>,
      callback: TypedMethodCallback<Return>,
    ]
  ): void;
  call(...args: unknown[]): void {
    let callback: TypedMethodCallback<Return> | undefined;
    if (typeof args.at(-1) === "function") {
      callback = args.pop() as TypedMethodCallback<Return>;
    }

    this.breadcrumb(args);

    const finished = this.trackPending();
    // oxlint-disable-next-line typescript/no-deprecated -- the sync variant is for client code
    Meteor.call(
      this.name,
      ...args,
      (error: Meteor.Error | undefined, result: z.output<Return>) => {
        finished();
        if (error) {
          this.logError(error, args);
        }
        callback?.(error, result);
      },
    );
  }

  async callPromise<T extends z.input<Args>>(
    ...args: ExactCallArgs<T, z.input<Args>>
  ): Promise<z.output<Return>> {
    this.breadcrumb(args);

    const finished = this.trackPending();
    try {
      const result = await Meteor.callAsync(this.name, ...args);
      return result as z.output<Return>;
    } catch (error) {
      this.logError(error, args);
      throw error;
    } finally {
      finished();
    }
  }
}

export default TypedMethod;
