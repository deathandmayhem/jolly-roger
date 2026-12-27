import type { Meteor, Subscription } from "meteor/meteor";

export default class StubSubscription implements Subscription {
  stopHooks: (() => void)[] = [];

  stopped = false;

  onStop(func: () => void): void {
    if (this.stopped) {
      func();
    } else {
      this.stopHooks.push(func);
    }
  }

  data: Map<
    string /* collection */,
    Map<string /* id */, Record<string, any> /* fields */>
  > = new Map();

  // How many added, changed, and removed calls this has received
  messageCount = 0;

  added(collection: string, id: string, fields: Record<string, any>): void {
    if (this.stopped) return;
    this.messageCount += 1;
    let collectionMap = this.data.get(collection);
    if (!collectionMap) {
      collectionMap = new Map();
      this.data.set(collection, collectionMap);
    }
    collectionMap.set(id, fields);
  }

  changed(collection: string, id: string, fields: Record<string, any>): void {
    if (this.stopped) return;
    this.messageCount += 1;
    const collectionMap = this.data.get(collection);
    if (!collectionMap) {
      throw new Error(`Collection ${collection} not found`);
    }
    const doc = collectionMap.get(id);
    if (!doc) {
      throw new Error(`Document ${id} not found in collection ${collection}`);
    }
    collectionMap.set(id, { ...doc, ...fields });
  }

  removed(collection: string, id: string): void {
    if (this.stopped) return;
    this.messageCount += 1;
    const collectionMap = this.data.get(collection);
    if (!collectionMap) {
      throw new Error(`Collection ${collection} not found`);
    }
    if (!collectionMap.delete(id)) {
      throw new Error(`Document ${id} not found in collection ${collection}`);
    }
  }

  ready() {
    /* noop */
  }

  stop() {
    this.stopped = true;
    this.stopHooks.forEach((hook) => hook());
    this.stopHooks = [];
  }

  error(_error: Error) {
    /* noop */
  }

  unblock() {
    /* noop */
  }

  userId: string | null = null;

  get connection(): Meteor.Connection {
    throw new Error("Method not implemented.");
  }
}
