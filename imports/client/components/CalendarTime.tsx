import { Meteor } from "meteor/meteor";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import {
  calendarTimeFormat,
  shortCalendarTimeFormat,
} from "../../lib/calendarTimeFormat";

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

let lastDay = startOfToday();
let interval: number | undefined;
const listeners = new Set<() => void>();

function checkDay() {
  const day = startOfToday();
  if (day !== lastDay) {
    lastDay = day;
    listeners.forEach((listener) => listener());
  }
}

function subscribe(listener: () => void) {
  // Check every minute rather than scheduling a deadline - if the computer is
  // asleep, it can delay timeouts
  interval ??= Meteor.setInterval(checkDay, 60 * 1000);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && interval !== undefined) {
      Meteor.clearInterval(interval);
      interval = undefined;
    }
  };
}

const CalendarTime = ({
  date,
  short = false,
}: {
  date: Date;
  short?: boolean;
}) => {
  const { t, i18n } = useTranslation();
  const day = useSyncExternalStore(subscribe, startOfToday);
  const format = short ? shortCalendarTimeFormat : calendarTimeFormat;
  return format(date, t, i18n.language, new Date(day));
};

export default CalendarTime;
