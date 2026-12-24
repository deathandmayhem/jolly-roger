import Guesses from "../lib/models/Guesses";
import GlobalHooks from "./GlobalHooks";

export default async function createGuessInternal(
  guess: Parameters<typeof Guesses.insertAsync>[0],
) {
  const guessId = await Guesses.insertAsync(guess);

  await GlobalHooks.runGuessCreatedHooks(guessId);

  return guessId;
}
