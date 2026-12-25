import type express from "express";
import type z from "zod";
import { ZodError } from "zod";
import assertStrictSchema from "../assertStrictSchema";
import expressAsyncWrapper from "../expressAsyncWrapper";

function parseInput<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
): Promise<z.output<Schema>> {
  return schema.parseAsync(input).catch((error: unknown) => {
    if (error instanceof ZodError) {
      // Express uses this as the response status. In production it only sends
      // the status text to the client, but it logs the original error.
      (error as ZodError & { status?: number }).status = 400;
    }
    throw error;
  });
}

export default function validatedHandler<
  Params extends z.ZodType,
  Body extends z.ZodType = z.ZodUndefined,
>(
  name: string,
  {
    params,
    body,
    run,
  }: {
    params: Params;
    body?: Body;
    run: (
      input: { params: z.output<Params>; body: z.output<Body> },
      res: express.Response,
    ) => Promise<void>;
  },
): express.Handler {
  assertStrictSchema(params, `API ${name} params`);
  if (body) {
    assertStrictSchema(body, `API ${name} body`);
  }

  return expressAsyncWrapper(async (req, res) => {
    const input = {
      params: await parseInput(params, req.params),
      body: (body
        ? await parseInput(body, req.body)
        : undefined) as z.output<Body>,
    };
    await run(input, res);
  });
}
