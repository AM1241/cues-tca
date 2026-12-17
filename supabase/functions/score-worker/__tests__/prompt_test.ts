/**
 * Pure tests for the scoring prompt renderer (no database, no network).
 *
 *   deno test supabase/functions/score-worker/__tests__/prompt_test.ts
 */
import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1.0.19";
import { buildScoringPrompt, renderTheme, type ThemeSnapshotEntry } from "../prompt.ts";

const TEMPLATE = "Domain: {{DOMAIN}}\nThemes:\n{{THEMES}}\nSource: {{SOURCE}}\nPost ID: {{POST_ID}}\n\n{{POST_TEXT}}";
const post = { sourceName: "CREA", postId: "p1", text: "A drone maps crop vigour." };

// The renderer of 0031 and earlier, kept here as the reference: a theme without
// a description must produce exactly what it always did.
function legacyRender(template: string, p: typeof post, themes: ThemeSnapshotEntry[], domain: string): string {
  const themesBlock = themes.map((t) => `- ${t.theme_id} (${t.label})`).join("\n");
  return template
    .replaceAll("{{DOMAIN}}", domain)
    .replaceAll("{{THEMES}}", themesBlock)
    .replaceAll("{{SOURCE}}", p.sourceName)
    .replaceAll("{{POST_ID}}", p.postId)
    .replaceAll("{{POST_TEXT}}", p.text);
}

Deno.test("a theme without a description renders exactly as before 0036", () => {
  const themes = [
    { theme_id: "soil", label: "soil", position: 1 },
    { theme_id: "regenerative", label: "regenerative", position: 2 },
  ];
  assertEquals(buildScoringPrompt(TEMPLATE, post, themes, "food"), legacyRender(TEMPLATE, post, themes, "food"));
});

Deno.test("a blank description is treated as none", () => {
  assertEquals(renderTheme({ theme_id: "soil", label: "soil", position: 1, description: "   " }), "- soil (soil)");
});

Deno.test("a description follows on its own line, whitespace collapsed", () => {
  const line = renderTheme({
    theme_id: "food_waste",
    label: "Food waste & upcycling",
    position: 1,
    description: "  demand forecasting,\n food rescue  ",
  });
  assertEquals(line, "- food_waste (Food waste & upcycling)\n  What counts for this theme: demand forecasting, food rescue");
});

Deno.test("placeholders inside a description or a post are not substituted again", () => {
  const themes = [{ theme_id: "x", label: "x", position: 1, description: "see {{POST_TEXT}} and {{SOURCE}}" }];
  const out = buildScoringPrompt(TEMPLATE, { ...post, text: "costs $& and {{DOMAIN}}" }, themes, "food");
  assertStringIncludes(out, "What counts for this theme: see {{POST_TEXT}} and {{SOURCE}}");
  assertStringIncludes(out, "costs $& and {{DOMAIN}}");
  assertEquals(out.split("A drone").length, 1, "post text appears nowhere it was not asked for");
});
