import { setImmediate } from "node:timers/promises";
import { afterEach } from "vitest";

// Let the worker receive task-update acknowledgements between synchronous audits.
afterEach(() => setImmediate());
