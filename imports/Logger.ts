import Bugsnag from "@bugsnag/js";
import { createLogger } from "winston";
import Transport from "winston-transport";

class BugsnagTransport extends Transport {
  declare public levels: Record<string, number>;

  public log(
    {
      level,
      message,
      userId: _userId,
      error,
      ...rest
    }: {
      level: string;
      message: string;
      userId?: string;
      error?: unknown;
      [key: string]: any;
    },
    next: () => void,
  ) {
    if (!Bugsnag.isStarted()) {
      next();
      return;
    }
    if (!error || !(error instanceof Error)) {
      next();
      return;
    }

    Bugsnag.notify(
      error,
      (event) => {
        event.context = message;

        if (this.levels[level]! <= this.levels.error!) {
          event.severity = "error";
        } else if (this.levels[level]! <= this.levels.warn!) {
          event.severity = "warning";
        } else {
          event.severity = "info";
        }

        event.addMetadata("extra", rest);
      },
      next,
    );
  }
}

const logger = createLogger({
  level: "verbose",
  // oxlint-disable-next-line typescript/no-unsafe-class-instance-assignment -- rule false positive
  transports: [new BugsnagTransport({ level: "warn" })],
});

export { logger };

const log = function (
  level: string,
  message: string,
  opts: {
    error?: unknown /* allow error to be unknown since that's what gets caught */;
    [key: string]: any;
  } = {},
) {
  logger.log(level, message, opts);
};

export default {
  log,
  error: log.bind(null, "error"),
  warn: log.bind(null, "warn"),
  info: log.bind(null, "info"),
  verbose: log.bind(null, "verbose"),
  debug: log.bind(null, "debug"),
};
