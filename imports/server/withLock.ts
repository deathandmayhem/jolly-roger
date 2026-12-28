import { Meteor } from "meteor/meteor";
import Logger from "../Logger";
import ignoringDuplicateKeyErrors from "./ignoringDuplicateKeyErrors";
import type { LockType } from "./models/Locks";
import Locks from "./models/Locks";

// 10 seconds
export const PREEMPT_TIMEOUT = 10000;

function tryAcquire(name: string) {
  return ignoringDuplicateKeyErrors(() => {
    return Locks.insertAsync({ name });
  });
}

async function release(lock: string) {
  await Locks.removeAsync(lock);
}

async function renew(id: string) {
  const updated = await Locks.updateAsync(id, {
    $set: { renewedAt: new Date() },
  });
  if (updated === 0) {
    // we've already been preempted
    throw new Error(`Lock was preempted: id=${id}`);
  }
}

// If a lock goes PREEMPT_TIMEOUT without being renewed, another process can
// preempt it. That doesn't stop the original critSection, so the two can
// overlap. Ideally that would never happen, but we'd rather risk an overlap than
// get stuck waiting on a process that died or hung.
//
// If an overlap would be a problem, call `renew` periodically and stop working
// if it throws.
export default async function withLock<T>(
  name: string,
  critSection: (renew: () => Promise<void>) => Promise<T>,
) {
  while (true) {
    let handle: Meteor.LiveQueryHandle | undefined;
    let lock: string | undefined;
    let timeoutHandle: number | undefined;

    const cleanupWatches = () => {
      if (handle) {
        handle.stop();
        handle = undefined;
      }
      if (timeoutHandle) {
        Meteor.clearTimeout(timeoutHandle);
        timeoutHandle = undefined;
      }
    };
    try {
      const cursor = Locks.find({ name });

      // Setup the watch now so we don't race between when we check
      // for the lock and when we wait for preemption
      const removed = new Promise<undefined>((resolve, reject) => {
        cursor
          .observeChangesAsync({
            removed() {
              resolve(undefined);
            },
          })
          .then((handleThunk) => {
            handle = handleThunk;
          })
          .catch(reject);
      });

      lock = await tryAcquire(name);
      if (lock) {
        const lockId = lock;
        return await critSection(() => renew(lockId));
      }

      // Lock is held, so wait until we can preempt
      const timedOut = new Promise<LockType | undefined>((resolve) => {
        const waitForDeadline = async () => {
          const otherLock = (await cursor.fetchAsync())[0];
          if (!otherLock) {
            // Lock was deleted, so removed promise will resolve
            resolve(undefined);
            return;
          }

          const deadline =
            (otherLock.renewedAt || otherLock.createdAt).getTime() +
            PREEMPT_TIMEOUT;
          const timeout = deadline - Date.now();

          if (timeout <= 0) {
            // Lock is expired, so we can preempt it
            resolve(otherLock);
            return;
          }

          // Otherwise wait until expiration and then check again
          timeoutHandle = Meteor.setTimeout(checkDeadline, timeout);
        };
        const checkDeadline = () => {
          waitForDeadline().catch((error) => {
            Logger.error("withLock waitForDeadline() threw", { name, error });
          });
        };
        checkDeadline();
      });

      // If we time out, then preempt
      const preemptableLock = await Promise.race([removed, timedOut]);
      cleanupWatches();
      if (preemptableLock) {
        Logger.warn("Preempting lock", { id: preemptableLock._id, name });
        await Locks.removeAsync({
          _id: preemptableLock._id,
          renewedAt: preemptableLock.renewedAt,
        });
      }
    } finally {
      cleanupWatches();

      if (lock) {
        await release(lock);
      }
    }
  }
}
