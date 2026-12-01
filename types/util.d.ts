import type { InspectContext } from "node:util";

declare module "util" {
  // @sapphire/shapeshift 4 (via discord.js) imports this, but @types/node 26
  // calls it InspectContext
  export interface InspectOptionsStylized extends InspectContext {}
}
