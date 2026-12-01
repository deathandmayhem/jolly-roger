/**
 * Require that the Node and npm versions we pin match the ones Meteor bundles.
 *
 * Run this with `meteor npm run`, because it compares against the Node and npm
 * that it's running under.
 */

import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

const read = (file: string) =>
  fs.readFile(path.join(dirname, "..", file), "utf8");

interface Pin {
  file: string;
  what: string;
  pinned: string | undefined;
  want: string;
}

const main = async () => {
  // npm sets this for scripts it runs, e.g. "npm/11.20.0 node/v26.13.1 ..."
  const npmVersion =
    process.env.npm_config_user_agent?.match(/^npm\/(\S+)/)?.[1];
  if (
    !npmVersion ||
    !process.execPath.includes(`${path.sep}.meteor${path.sep}`)
  ) {
    process.stderr.write(
      "Run this with `meteor npm run lint:versions`, because it checks against Meteor's Node and npm\n",
    );
    process.exit(1);
  }
  const nodeMajor = Number.parseInt(process.versions.node, 10);

  const [dockerfile, packageJson, dependabot] = await Promise.all([
    read("Dockerfile"),
    read("package.json"),
    read(".github/dependabot.yml"),
  ]);
  const { packageManager, devDependencies } = JSON.parse(packageJson) as {
    packageManager?: string;
    devDependencies?: Record<string, string>;
  };

  const pins: Pin[] = [
    {
      file: "Dockerfile",
      what: "NodeSource repo",
      pinned: dockerfile.match(/deb\.nodesource\.com\/(node_\d+\.x)/)?.[1],
      want: `node_${nodeMajor}.x`,
    },
    {
      file: "package.json",
      what: "@types/node major version",
      pinned: devDependencies?.["@types/node"]?.match(/^[\^~]?(\d+)\./)?.[1],
      want: `${nodeMajor}`,
    },
    {
      file: ".github/dependabot.yml",
      what: "@types/node ignore rule",
      pinned: dependabot.match(
        /dependency-name: "@types\/node"\s+versions:\s*\[\s*"([^"]+)"\s*\]/,
      )?.[1],
      want: `>=${nodeMajor + 1}`,
    },
    {
      file: "package.json",
      what: "packageManager",
      pinned: packageManager,
      want: `npm@${npmVersion}`,
    },
  ];

  const mismatches = pins.filter(({ pinned, want }) => pinned !== want);
  if (mismatches.length > 0) {
    process.stderr.write(
      `Meteor bundles Node ${process.version} and npm ${npmVersion}, but:\n`,
    );
    for (const { file, what, pinned, want } of mismatches) {
      process.stderr.write(
        pinned === undefined
          ? `  ${file}: no ${what} found (want ${want})\n`
          : `  ${file}: ${what} is ${pinned} (want ${want})\n`,
      );
    }
    process.exit(1);
  }

  process.exit(0);
};

await main();
