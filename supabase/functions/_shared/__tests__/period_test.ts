/**
 *   deno test supabase/functions/_shared/__tests__/period_test.ts
 */
import { assertEquals, assertThrows } from "jsr:@std/assert@1.0.19";
import { parsePeriod } from "../period.ts";
import { RequestError } from "../errors.ts";

Deno.test("no period means no window", () => {
  assertEquals(parsePeriod({}), null);
  assertEquals(parsePeriod({ period_start: null, period_end: null }), null);
});

Deno.test("a period is normalised to ISO timestamps", () => {
  assertEquals(parsePeriod({ period_start: "2026-11-10", period_end: "2026-12-10T00:00:00+01:00" }), {
    from: "2026-11-10T00:00:00.000Z",
    to: "2026-12-09T23:00:00.000Z",
  });
});

Deno.test("half a period, bad dates or a reversed period are refused", () => {
  assertThrows(() => parsePeriod({ period_start: "2026-11-10" }), RequestError);
  assertThrows(() => parsePeriod({ period_start: "nope", period_end: "2026-12-10" }), RequestError);
  assertThrows(() => parsePeriod({ period_start: "2026-12-10", period_end: "2026-11-10" }), RequestError);
});
