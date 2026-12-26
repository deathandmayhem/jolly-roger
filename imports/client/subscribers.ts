// Pseudo-collection used by subscriber tracking
import { Mongo } from "meteor/mongo";

export type SubscriberType = {
  _id: string;
  name: string;
  user: string;
};

export const Subscribers = new Mongo.Collection<SubscriberType>("subscribers");
