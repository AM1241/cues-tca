/**
 * Optional working period sent by the browser: { period_start, period_end }
 * (ISO timestamps, end exclusive). Both or neither.
 *
 * The same rule anonymize-worker applies (0035, its own copy in index.ts, left
 * there so that function needs no redeploy); score-worker uses this one (0036).
 */
import { RequestError } from "./errors.ts";

export interface PublishedWindow {
  /** ISO timestamp, inclusive. */
  from: string;
  /** ISO timestamp, exclusive. */
  to: string;
}

export function parsePeriod(body: Record<string, unknown>): PublishedWindow | null {
  const start = body.period_start;
  const end = body.period_end;
  if ((start === undefined || start === null) && (end === undefined || end === null)) return null;
  if (typeof start !== "string" || typeof end !== "string") {
    throw new RequestError(400, "period_start and period_end must be given together, as ISO timestamps.");
  }
  const from = Date.parse(start);
  const to = Date.parse(end);
  if (Number.isNaN(from) || Number.isNaN(to)) {
    throw new RequestError(400, "period_start and period_end must be valid ISO timestamps.");
  }
  if (from >= to) throw new RequestError(400, "period_start must be before period_end.");
  return { from: new Date(from).toISOString(), to: new Date(to).toISOString() };
}
