import type { Mongo } from "meteor/mongo";
import { z } from "zod";
import type { $ZodObjectConfig, $ZodShape, output, util } from "zod/v4/core";
import { deleted } from "./customTypes";
import type { Selector, SelectorToResultType } from "./Model";
import Model, { type SchemaWithId } from "./Model";
import type ValidateSelector from "./ValidateSelector";

const injectQuery = <S extends Mongo.Selector<any>>(
  selector: S | string | undefined,
  injection: S,
) => {
  if (!selector) {
    return injection;
  }
  if (typeof selector === "string") {
    return { _id: selector, ...injection };
  }
  if ("$query" in selector) {
    return {
      ...selector,
      $query: {
        $and: [selector.$query, injection],
      },
    };
  }

  return {
    $and: [selector, injection],
  };
};

const injectOptions = <Opts extends Mongo.Options<any>>(
  options: Opts | undefined,
) => {
  if (options?.projection) {
    return {
      ...options,
      projection: {
        ...options.projection,
        deleted: 1,
      },
    };
  }

  return options;
};

type SoftDeletedSchema<Schema extends z.ZodType> =
  Schema extends z.ZodObject<
    infer Shape extends $ZodShape,
    infer Config extends $ZodObjectConfig
  >
    ? z.ZodObject<util.Extend<Shape, { deleted: typeof deleted }>, Config>
    : z.ZodIntersection<Schema, z.ZodObject<{ deleted: typeof deleted }>>;

// The output type of a SoftDeletedModel's full schema (including _id via Model)
type SDModelType<Schema extends z.ZodType> = output<
  SchemaWithId<SoftDeletedSchema<Schema>>
>;

class SoftDeletedModel<Schema extends z.ZodType> extends Model<
  SoftDeletedSchema<Schema>
> {
  constructor(name: string, schema: Schema) {
    super(
      name,
      (schema instanceof z.ZodObject
        ? schema.extend({ deleted })
        : schema.and(z.object({ deleted }))) as any,
    );
  }

  destroyAsync<const S extends Selector<SDModelType<Schema>>>(
    selector: S & ValidateSelector<SDModelType<Schema>, S>,
  ): Promise<number> {
    return this.updateAsync(
      selector as any,
      { $set: { deleted: true } } as any,
      {
        multi: true,
      },
    );
  }

  undestroyAsync<const S extends Selector<SDModelType<Schema>>>(
    selector: S & ValidateSelector<SDModelType<Schema>, S>,
  ): Promise<number> {
    return this.updateAsync(
      selector as any,
      { $set: { deleted: false } } as any,
      {
        multi: true,
      },
    );
  }

  protected override scopeSelector(
    selector: Selector<any> | undefined,
  ): Selector<any> {
    return injectQuery(selector, { deleted: false });
  }

  protected override scopeOptions(
    options: Mongo.Options<any> | undefined,
  ): Mongo.Options<any> | undefined {
    return injectOptions(options);
  }

  findAllowingDeleted<const S extends Selector<SDModelType<Schema>>>(
    selector?: S & ValidateSelector<SDModelType<Schema>, S>,
    options?: Omit<Mongo.Options<any>, "transform">,
  ): Mongo.Cursor<SelectorToResultType<SDModelType<Schema>, S>> {
    return this.collection.find(selector ?? {}, injectOptions(options)) as any;
  }

  /** @deprecated Use findOneAllowingDeletedAsync on the server */
  findOneAllowingDeleted<const S extends Selector<SDModelType<Schema>>>(
    selector?: S & ValidateSelector<SDModelType<Schema>, S>,
    options?: Omit<Mongo.Options<any>, "transform">,
  ): SelectorToResultType<SDModelType<Schema>, S> | undefined {
    // oxlint-disable-next-line typescript/no-deprecated -- the sync variant is for client code
    return this.collection.findOne(
      selector ?? {},
      injectOptions(options),
    ) as any;
  }

  findOneAllowingDeletedAsync<const S extends Selector<SDModelType<Schema>>>(
    selector?: S & ValidateSelector<SDModelType<Schema>, S>,
    options?: Omit<Mongo.Options<any>, "transform">,
  ): Promise<SelectorToResultType<SDModelType<Schema>, S> | undefined> {
    return this.collection.findOneAsync(
      selector ?? {},
      injectOptions(options),
    ) as any;
  }

  findDeleted<const S extends Selector<SDModelType<Schema>>>(
    selector?: S & ValidateSelector<SDModelType<Schema>, S>,
    options?: Omit<Mongo.Options<any>, "transform">,
  ): Mongo.Cursor<SelectorToResultType<SDModelType<Schema>, S>> {
    return this.collection.find(
      injectQuery(selector, { deleted: true }) as any,
      injectOptions(options),
    ) as any;
  }

  /** @deprecated Use findOneDeletedAsync on the server */
  findOneDeleted<const S extends Selector<SDModelType<Schema>>>(
    selector?: S & ValidateSelector<SDModelType<Schema>, S>,
    options?: Omit<Mongo.Options<any>, "transform">,
  ): SelectorToResultType<SDModelType<Schema>, S> | undefined {
    // oxlint-disable-next-line typescript/no-deprecated -- the sync variant is for client code
    return this.collection.findOne(
      injectQuery(selector, { deleted: true }) as any,
      injectOptions(options),
    ) as any;
  }

  findOneDeletedAsync<const S extends Selector<SDModelType<Schema>>>(
    selector?: S & ValidateSelector<SDModelType<Schema>, S>,
    options?: Omit<Mongo.Options<any>, "transform">,
  ): Promise<SelectorToResultType<SDModelType<Schema>, S> | undefined> {
    return this.collection.findOneAsync(
      injectQuery(selector, { deleted: true }) as any,
      injectOptions(options),
    ) as any;
  }
}

export default SoftDeletedModel;
