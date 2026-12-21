import Logger from "../../Logger";
import type { PuzzleType } from "../../lib/models/Puzzles";
import type HookSet from "./Hookset";
import type { HookFunctionName } from "./Hookset";

// No deps, just defines what a set of hooks looks like and a place
// to hold them.
class HooksRegistry {
  public registeredHooks: HookSet[];

  constructor() {
    this.registeredHooks = [];
  }

  addHookSet(hookSet: HookSet) {
    this.registeredHooks.push(hookSet);
  }

  removeHookSet(hookSet: HookSet) {
    const index = this.registeredHooks.indexOf(hookSet);
    if (index !== -1) {
      this.registeredHooks.splice(index, 1);
    }
  }

  private async runHooks<K extends HookFunctionName>(
    functionName: K,
    ...args: Parameters<NonNullable<HookSet[K]>>
  ) {
    for (const hookSet of this.registeredHooks) {
      const hook = hookSet[functionName] as
        | ((...a: typeof args) => void | Promise<void>)
        | undefined;
      if (hook) {
        try {
          await hook.apply(hookSet, args);
        } catch (error) {
          Logger.error("Error while running hook", {
            hook: functionName,
            hookSet: hookSet.name,
            error,
          });
        }
      }
    }
  }

  async runAnnouncementHooks(announcementId: string) {
    await this.runHooks("onAnnouncement", announcementId);
  }

  async runPuzzleCreatedHooks(puzzleId: string) {
    await this.runHooks("onPuzzleCreated", puzzleId);
  }

  async runPuzzleUpdatedHooks(puzzleId: string, oldPuzzle: PuzzleType) {
    await this.runHooks("onPuzzleUpdated", puzzleId, oldPuzzle);
  }

  async runPuzzleSolvedHooks(puzzleId: string, answer: string) {
    await this.runHooks("onPuzzleSolved", puzzleId, answer);
  }

  async runPuzzleNoLongerSolvedHooks(puzzleId: string, answer: string) {
    await this.runHooks("onPuzzleNoLongerSolved", puzzleId, answer);
  }

  async runChatMessageCreatedHooks(chatMessageId: string) {
    await this.runHooks("onChatMessageCreated", chatMessageId);
  }

  async runGuessCreatedHooks(guessId: string) {
    for (const hook of this.registeredHooks) {
      if (hook.onGuessCreated) {
        try {
          await hook.onGuessCreated(guessId);
        } catch (error) {
          Logger.error("Error while running hook", {
            hook: "onGuessCreated",
            hookSet: hook.name,
            error,
          });
        }
      }
    }
  }
}

export default HooksRegistry;
