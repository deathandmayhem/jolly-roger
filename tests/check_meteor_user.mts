/**
 * Require that client code gets the logged-in user in a way that suits where it
 * can render.
 *
 * useMeteorUser and useMeteorUserId throw outside of AuthenticatedPage, whereas
 * Meteor.user() and Meteor.userId() can be null, which is only worth handling
 * in code that can render while logged out.
 *
 * To tell which is which, we follow imports from the client entry point without
 * entering AuthenticatedRoutes, which wraps all of its routes in
 * AuthenticatedPage. Any module we reach might be used while logged out, so it
 * can't use the hooks. The rest of the client only runs while logged in, so it
 * should use the hooks instead of asking Meteor.
 *
 * This works on whole modules, so if a logged-out page needs one export of a
 * module that also uses the hooks, move that export to its own module.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "@swc/core";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const ENTRY = "client/main.ts";
const CLIENT_DIR = "imports/client";
const BOUNDARY = "imports/client/components/AuthenticatedRoutes.tsx";
const HOOKS = "imports/client/hooks/useMeteorUser.tsx";

interface MeteorCall {
  line: number;
  name: string;
}

interface Module {
  imports: string[];
  meteorCalls: MeteorCall[];
}

// We walk the AST generically, so don't bother with swc's types
type Node = Record<string, any>;

const isFile = async (file: string) => {
  try {
    return (await fs.stat(path.join(root, file))).isFile();
  } catch {
    return false;
  }
};

const resolveImport = async (
  from: string,
  specifier: string,
): Promise<string | undefined> => {
  if (!specifier.startsWith(".")) return undefined;
  const base = path.join(path.dirname(from), specifier);
  for (const suffix of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
    if (await isFile(base + suffix)) return base + suffix;
  }
  throw new Error(`Could not resolve ${specifier} from ${from}`);
};

const isTypeOnly = (node: Node): boolean => {
  if (node.typeOnly) return true;
  const specifiers: Node[] = node.specifiers ?? [];
  return specifiers.length > 0 && specifiers.every((s) => s.isTypeOnly);
};

const parseModule = async (file: string): Promise<Module> => {
  // swc's offsets are in bytes and relative to an arbitrary base, which we can
  // only learn from where the first token is. Prepend one to pin it to the start.
  const source = `;${await fs.readFile(path.join(root, file), "utf8")}`;
  const bytes = Buffer.from(source);
  const ast = await parse(source, {
    syntax: "typescript",
    tsx: file.endsWith(".tsx"),
    decorators: true,
  });
  const lineOf = (node: Node) =>
    bytes
      .subarray(0, node.span.start - ast.span.start)
      .toString()
      .split("\n").length;

  const specifiers: string[] = [];
  const meteorCalls: MeteorCall[] = [];
  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (typeof node !== "object" || node === null) return;
    const n = node as Node;
    switch (n.type) {
      case "ImportDeclaration":
      case "ExportNamedDeclaration":
      case "ExportAllDeclaration":
        if (n.source && !isTypeOnly(n)) specifiers.push(n.source.value);
        break;
      case "CallExpression": {
        const isImport =
          n.callee.type === "Import" ||
          (n.callee.type === "Identifier" && n.callee.value === "require");
        const argument = n.arguments[0]?.expression;
        if (isImport && argument?.type === "StringLiteral") {
          specifiers.push(argument.value);
        }
        break;
      }
      case "MemberExpression":
        if (
          n.object.type === "Identifier" &&
          n.object.value === "Meteor" &&
          ["user", "userId"].includes(n.property.value)
        ) {
          meteorCalls.push({
            line: lineOf(n),
            name: `Meteor.${n.property.value}()`,
          });
        }
        break;
      default:
    }
    Object.values(n).forEach(visit);
  };
  visit(ast.body);

  const imports = await Promise.all(
    specifiers.map((s) => resolveImport(file, s)),
  );
  return {
    imports: imports.filter((i) => i !== undefined),
    meteorCalls,
  };
};

const main = async () => {
  for (const file of [ENTRY, BOUNDARY, HOOKS]) {
    if (!(await isFile(file))) {
      throw new Error(`${file} is missing; did it move? Update this check.`);
    }
  }

  const errors: string[] = [];

  // Breadth-first, recording how we got to each module, so that we can report
  // the shortest path
  const importedBy = new Map<string, string | undefined>([[ENTRY, undefined]]);
  const queue = [ENTRY];
  let sawBoundary = false;
  for (const file of queue) {
    if (!/\.tsx?$/.test(file)) continue;
    const { imports } = await parseModule(file);
    for (const imported of imports) {
      if (imported === BOUNDARY) {
        sawBoundary = true;
      } else if (imported === HOOKS) {
        const chain: string[] = [];
        for (
          let current: string | undefined = file;
          current;
          current = importedBy.get(current)
        ) {
          chain.unshift(current);
        }
        errors.push(
          `${file} uses useMeteorUser, but might render while logged out:\n` +
            `${chain.map((f) => `      ${f}`).join("\n")}\n` +
            `    Use Meteor.user() and handle null, or only import it via ${path.basename(BOUNDARY)}.`,
        );
      } else if (!importedBy.has(imported)) {
        importedBy.set(imported, file);
        queue.push(imported);
      }
    }
  }
  if (!sawBoundary) {
    throw new Error(`${BOUNDARY} isn't reachable from ${ENTRY}`);
  }

  const clientFiles = (
    await fs.readdir(path.join(root, CLIENT_DIR), { recursive: true })
  )
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => path.join(CLIENT_DIR, f))
    .toSorted();
  for (const file of clientFiles) {
    if (file === HOOKS || importedBy.has(file)) continue;
    const { meteorCalls } = await parseModule(file);
    for (const { line, name } of meteorCalls) {
      const hook =
        name === "Meteor.user()" ? "useMeteorUser" : "useMeteorUserId";
      errors.push(
        `${file}:${line} uses ${name}, but only renders while logged in.\n` +
          `    Use ${hook}() instead, which is never null.`,
      );
    }
  }

  if (errors.length > 0) {
    process.stderr.write("Meteor user errors:\n\n");
    for (const error of errors) {
      process.stderr.write(`  ${error}\n\n`);
    }
    process.exit(1);
  }
};

await main();
