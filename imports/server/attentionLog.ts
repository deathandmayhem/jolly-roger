import { isDeepStrictEqual } from "node:util";
import { Accounts } from "meteor/accounts-base";
import { Meteor } from "meteor/meteor";
import { Random } from "meteor/random";
import Flags from "../Flags";
import Logger from "../Logger";
import type { AttentionStateSignalType } from "../lib/engagement/attentionSignals";
import { registerPeriodicCleanupHook } from "./garbage-collection";
import ignoringDuplicateKeyErrors from "./ignoringDuplicateKeyErrors";
import type {
  AttentionEventType,
  AttentionTransitionType,
} from "./models/AttentionTransitions";
import AttentionTransitions from "./models/AttentionTransitions";
import onExit from "./onExit";
import serverId from "./serverId";

// Recording of raw attention events (in AttentionTransitions) to subsequently
// be consumed by the reducer into AttentionStates. Clients don't report their
// own close events, so we track the session each Meteor connection has open so
// that we can append its close when necessary.

interface AttentionKey {
  user: string;
  connection: string;
  tab: string;
}

interface AttentionContext {
  hunt?: string;
  puzzle?: string;
}

async function insertEvent(
  key: AttentionKey,
  event: AttentionEventType,
  dedupKey: string,
  at: Date,
): Promise<void> {
  await ignoringDuplicateKeyErrors(() =>
    AttentionTransitions.insertAsync({
      ...key,
      ...event,
      server: serverId,
      ts: at,
      dedupKey,
    }),
  );
}

// Store an event for initial load or navigation
export function appendContext(
  key: AttentionKey,
  { hunt, puzzle }: AttentionContext,
  dedupKey: string,
  at: Date,
): Promise<void> {
  return insertEvent(key, { signal: "context", hunt, puzzle }, dedupKey, at);
}

// Store an event when a session ends (on disconnect, logout, etc., or from the
// dead-server sweep)
export function appendClose(key: AttentionKey, at: Date): Promise<void> {
  return insertEvent(key, { signal: "close" }, Random.id(), at);
}

type ConnectionHandle = Pick<Meteor.Connection, "id" | "onClose">;

interface ConnectionState {
  // The session currently open on this connection, if any
  session?: AttentionKey;
  // Most recent write of either context or close signals.
  writes: Promise<void>;
}

// Track current attention state for all connections (even those not reporting
// attention state) across the complete lifetime of the connection - connect to
// disconnect.
const connections = new Map<string, ConnectionState>();

let lastTs = 0;

// Strictly increasing within this server (even within a millisecond, or if the
// clock steps backwards), since a rebuild replays the log in ts order and each
// connection's events are all timestamped by the same server
function now(): Date {
  lastTs = Math.max(Date.now(), lastTs + 1);
  return new Date(lastTs);
}

// Use enqueue for writes of context and close changes to ensure that they
// remain ordered correctly relative to each other.
function enqueue(
  state: ConnectionState,
  write: (at: Date) => Promise<void>,
): Promise<void> {
  const at = now();
  const written = state.writes.then(() => write(at));
  state.writes = written.catch(() => undefined);
  return written;
}

function endSession(state: ConnectionState): void {
  const { session } = state;
  if (!session) {
    return;
  }
  state.session = undefined;
  void enqueue(state, (at) => appendClose(session, at)).catch((error) => {
    Logger.warn("Failed to append attention close", { error });
  });
}

// Mirrors the `disable.attention_reporting` circuit breaker
let reportingDisabled = false;

// Keep this synchronous, so that the connection can't close (or the circuit
// breaker trip) between the check and opening the session
export function reportContext(
  key: AttentionKey,
  context: AttentionContext,
  dedupKey: string,
): Promise<void> | undefined {
  const state = connections.get(key.connection);
  if (!state || reportingDisabled) {
    return undefined;
  }
  const { session } = state;
  if (session && !isDeepStrictEqual(session, key)) {
    endSession(state);
  }
  state.session = key;
  return enqueue(state, (at) => appendContext(key, context, dedupKey, at));
}

export function reportSignal(
  key: AttentionKey,
  signal: AttentionStateSignalType,
  value: boolean,
  dedupKey: string,
): Promise<void> | undefined {
  if (reportingDisabled || !connections.has(key.connection)) {
    return undefined;
  }
  return insertEvent(key, { signal, value }, dedupKey, now());
}

export function trackConnection(connection: ConnectionHandle): void {
  const state: ConnectionState = { writes: Promise.resolve() };
  connections.set(connection.id, state);
  connection.onClose(() => {
    connections.delete(connection.id);
    endSession(state);
  });
}

Meteor.onConnection(trackConnection);

// Attention tracking is scoped to a specific user, but the connection survives
// logouts and logins. Close the old session when the user changes, and rely on
// the client to open a new one if a different user is now logged in.
// Note that it's possible (though unlikely) to login as a new user without
// first logging out, and resuming connections will "re-login" as the same user.
export function userChanged(
  connection: string,
  user: string | undefined,
): void {
  const state = connections.get(connection);
  if (state && state.session?.user !== user) {
    endSession(state);
  }
}

Accounts.onLogout(({ connection }: { connection: ConnectionHandle }) => {
  userChanged(connection.id, undefined);
});

Accounts.onLogin(
  ({
    connection,
    user,
  }: {
    connection: ConnectionHandle;
    user: Meteor.User;
  }) => {
    userChanged(connection.id, user._id);
  },
);

onExit(async () => {
  const states = [...connections.values()];
  for (const state of states) {
    endSession(state);
  }
  await Promise.all(states.map((state) => state.writes));
});

Meteor.startup(async () => {
  await Flags.observeChangesAsync("disable.attention_reporting", (disabled) => {
    reportingDisabled = disabled;
    if (!disabled) {
      return;
    }
    for (const state of connections.values()) {
      endSession(state);
    }
  });
});

// When a server dies, it never closes its sessions, so append a close for each
// one still open
registerPeriodicCleanupHook(async (deadServer) => {
  const openSessions = new Map<string, AttentionTransitionType>();
  for await (const transition of AttentionTransitions.find(
    { server: deadServer, signal: { $in: ["context", "close"] } },
    { sort: { ts: 1 } },
  )) {
    const key = `${transition.user}:${transition.connection}`;
    if (transition.signal === "context") {
      openSessions.set(key, transition);
    } else {
      openSessions.delete(key);
    }
  }

  const at = now();
  for (const { user, connection, tab } of openSessions.values()) {
    await appendClose({ user, connection, tab }, at);
  }
});
