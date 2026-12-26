import type { NpmModuleMongodb } from "meteor/npm-mongo";

// These types reject Mongo selectors that use fields which aren't in a model's
// schema.
//
// Mongo.Selector<T> doesn't do that. It's the MongoDB driver's Filter<T>, which
// includes RootFilterOperators<T>, which extends Document, and Document has an
// index signature that allows any key with any value. So Filter<T> checks the
// values of the top-level fields in T, but a misspelled field or a bad dotted
// path is just another key. The driver's StrictFilter<T> has the same problem.

// Distributes over unions, so that this accepts keys that only some variants
// declare
type KeyOfAny<T> = T extends unknown ? keyof T : never;

// The type of the field at a dotted path, or never if there isn't one. Like
// Mongo, looks inside the elements of arrays, with or without an index.
type FieldAtPath<T, Path> = 0 extends 1 & T
  ? any
  : string extends Path
    ? any // the path is only known at runtime
    : T extends readonly (infer Element)[]
      ? Path extends `${number}.${infer Rest}`
        ? FieldAtPath<Element, Rest>
        : Path extends `${number}`
          ? Element
          : FieldAtPath<Element, Path>
      : T extends object
        ? Path extends `${infer Key}.${infer Rest}`
          ? Key extends keyof T
            ? FieldAtPath<NonNullable<T[Key]>, Rest>
            : never
          : Path extends keyof T
            ? T[Path]
            : never
        : never;

// What a selector may contain at a dotted path: the same conditions that the
// driver allows for a top-level field of that type, or never if there's no such
// field
type ValidatePath<T, Path> = [FieldAtPath<T, Path>] extends [never]
  ? never
  : NpmModuleMongodb.Condition<FieldAtPath<T, Path>> | undefined;

// Validates each of the selectors in the array given to a logical operator
type ValidateSelectors<T, Selectors> = {
  [I in keyof Selectors]: ValidateSelector<T, Selectors[I]>;
};

// Given the inferred type S of a selector, builds a type with the same keys, but
// where the value of any key that isn't allowed is never. Nothing is assignable
// to never, so a function that takes S & ValidateSelector<T, S> rejects those
// keys. In order, a key is:
//
// - left alone if it's only known to be a string, e.g. if it's computed at
//   runtime, since there's nothing to check
// - checked recursively if it's a logical operator
// - left alone if it's a field in the schema, whose value Mongo.Selector already
//   checks, or another operator
// - checked against the field that it leads to if it's a dotted path
// - rejected otherwise
//
// We have to go through S because our find methods infer the selector's type, to
// narrow the type of their results. TypeScript doesn't look for excess properties
// when it infers a type parameter, so even a selector type that didn't allow any
// key wouldn't be enough for them.
//
// A selector that's been declared as a Mongo.Selector has that type's index
// signature in place of its own keys, so it isn't checked. That's the way to
// deliberately query for a field that isn't in the schema, e.g. in a migration.
//
// An ID is allowed through as unknown rather than S, because editors would
// otherwise suggest string's methods as keys when completing a selector.
type ValidateSelector<T, S> = S extends string
  ? unknown
  : S extends unknown
    ? {
        [K in keyof S]: string extends K
          ? S[K]
          : K extends "$and" | "$or" | "$nor"
            ? ValidateSelectors<T, S[K]>
            : K extends KeyOfAny<T> | `$${string}`
              ? S[K]
              : K extends `${string}.${string}`
                ? ValidatePath<T, K>
                : never;
      }
    : never;

// Every path that FieldAtPath accepts
type PathOf<T> = 0 extends 1 & T
  ? string
  : T extends readonly (infer Element)[]
    ? PathOf<Element> | `${number}` | `${number}.${PathOf<Element>}`
    : T extends Date
      ? never
      : T extends object
        ? {
            [K in keyof T & string]-?: K | `${K}.${PathOf<NonNullable<T[K]>>}`;
          }[keyof T & string]
        : never;

// A version of Mongo.Selector that only allows fields in the schema, for code
// that declares a selector's type rather than letting it be inferred. There's no
// inferred type to validate there, so this lists every path that's allowed, and
// leaves out the index signature that makes Mongo.Selector accept the rest.
//
// This relies on TypeScript's check for excess properties, which only applies to
// an object literal where its type is declared. If a callback (e.g. to map)
// returns part of the selector, declare the callback's return type too.
export type StrictSelector<T> = {
  [Path in PathOf<T>]?: NpmModuleMongodb.Condition<FieldAtPath<T, Path>>;
} & {
  $and?: StrictSelector<T>[];
  $or?: StrictSelector<T>[];
  $nor?: StrictSelector<T>[];
};

export default ValidateSelector;
