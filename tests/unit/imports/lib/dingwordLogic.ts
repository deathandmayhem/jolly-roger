import { assert } from "chai";
import type { DingwordWarning } from "../../../../imports/lib/dingwordLogic";
import {
  dingwordWarning,
  matchingDingwords,
  normalizedForDingwordSearch,
} from "../../../../imports/lib/dingwordLogic";
import type { ChatMessageContentType } from "../../../../imports/lib/models/ChatMessages";
import { contentFromMessage } from "../../../../imports/lib/models/ChatMessages";

function match(content: ChatMessageContentType, dingwords: string[]) {
  return matchingDingwords(
    normalizedForDingwordSearch({ content, sender: "sender", hunt: "hunt" }),
    dingwords,
  );
}

describe("matchingDingwords", function () {
  const cases: [message: string, dingword: string, matches: boolean][] = [
    // Words start after punctuation, not just after spaces
    ["(cryptic clue)", "crypt", true],
    ['she said "cryptic"', "crypt", true],
    ["she said 'cryptic'", "crypt", true],
    ["encrypted", "crypt", false],

    // A phrase matches consecutive words, with only the last as a prefix
    ["a text adventure!", "text adventure", true],
    ["text\nadventure", "text adventure", true],
    ["text adventures", "text adventure", true],
    ["text adventure", "text adv", true],
    ["text adventure", "tex adventure", false],
    ["adventure text", "text adventure", false],
    ["text and adventure", "text adventure", false],

    // Punctuation in a dingword separates words too
    ["text adventure", "text-adventure", true],
    ["music id?", "music-id", true],
    ["Magic: The Gathering", "magic: the gathering", true],
    ["board games", "board game", true],
    ["Destiny 2 raid", "destiny 2", true],

    // We drop apostrophes inside a word
    ["rubiks cube", "rubik's cube", true],
    ["Rubik’s Cube", "rubiks cube", true],
    ["don tell", "don't", false],

    // Quotes make the last word exact
    ["team", "tea", true],
    ["team", '"tea"', false],
    ["tea?", '"tea"', true],
    ["team", "“tea”", false],
    ["tea", "“tea”", true],
    ["team", '"tea', true],
    ["text adventures", '"text adventure"', false],

    ["CRYPTIC", "crypt", true],
    ["cryptic", "CRYPT", true],
    ["Это КРОССВОРД", "кросс", true],

    // A dingword without letters, digits or emoji never matches
    ["??? !!!", "???", false],
    ["anything", "", false],
    ["anything", '""', false],

    // Each emoji is a word, with or without a variation selector
    ["a 🦆 conundrum", "🦆", true],
    ["duck🦆", "🦆", true],
    ["👍🏽", "👍", true],
    ["\u2764 it", "\u2764\uFE0F", true],
    ["\u2714\uFE0F", "\u2764\uFE0F", false],

    // Han and kana are written without spaces, so each character is a word
    ["这是一个密码谜题", "密码", true],
    ["这是一个密码谜题", "谜语", false],
    ["这个cryptic谜题", "cryptic", true],
    ["这个cryptic谜题", "谜题", true],
    ["この暗号パズルは難しい", "パズル", true],
    ["コーヒーcup", "cup", true],
    ["ガス", "カス", false],

    ["ｃｒｙｐｔｉｃ", "cryptic", true],
    ["Café au lait", "cafe", true],
    ["cafe au lait", "café", true],
    ["cafe\u0301 au lait", "café", true],
    ["Οδύσσεια", "οδυσ", true],
  ];

  for (const [message, dingword, matches] of cases) {
    it(`${matches ? "matches" : "does not match"} ${JSON.stringify(dingword)} in ${JSON.stringify(message)}`, function () {
      assert.deepEqual(
        match(contentFromMessage(message), [dingword]),
        matches ? [dingword] : [],
      );
    });
  }

  it("returns every matching dingword in list order", function () {
    assert.deepEqual(
      match(contentFromMessage("the team crypts"), ["tea", "zebra", "crypt"]),
      ["tea", "crypt"],
    );
  });

  it("treats a mention as a word break", function () {
    const content: ChatMessageContentType = {
      type: "message",
      children: [
        { text: "text" },
        { type: "mention", userId: "someone" },
        { text: "adventure" },
      ],
    };
    assert.deepEqual(match(content, ["textadventure", "adventure"]), [
      "adventure",
    ]);
  });

  it("finds nothing in a message that is only a mention", function () {
    const content: ChatMessageContentType = {
      type: "message",
      children: [{ type: "mention", userId: "someone" }],
    };
    assert.deepEqual(match(content, ["crypt"]), []);
  });
});

describe("dingwordWarning", function () {
  const cases: [dingword: string, warning: DingwordWarning | undefined][] = [
    ["crypt", undefined],
    ["magic: the gathering", undefined],
    ["music-id", undefined],
    ["rubik’s cube", undefined],
    ['"tea"', undefined],
    ["魔法：风云会", undefined],
    ["duck 🦆", undefined],

    ["c++", { type: "ignoresSymbols", matchesAs: "c", exact: false }],
    ['"c++"', { type: "ignoresSymbols", matchesAs: "c", exact: true }],
    [
      "c# minor",
      { type: "ignoresSymbols", matchesAs: "c minor", exact: false },
    ],
    ["🦆!!", { type: "ignoresSymbols", matchesAs: "🦆", exact: false }],

    ["???", { type: "neverMatches" }],
  ];

  for (const [dingword, warning] of cases) {
    it(`gives ${JSON.stringify(dingword)} ${warning ? warning.type : "no warning"}`, function () {
      assert.deepEqual(dingwordWarning(dingword), warning);
    });
  }
});
