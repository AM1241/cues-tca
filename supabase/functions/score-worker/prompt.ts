/**
 * Scoring prompt + JSON schema.
 *
 * The prompt TEXT is not defined here — it is the immutable `prompt_template`
 * stored on the scoring_request (migration 0010, source
 * `public.scoring_prompt_template()`), so a historical result can always be
 * reproduced from its request row and a later template edit is distinguishable
 * from the one actually used. This file only *renders* that template by
 * substituting the placeholders, and derives the JSON schema from the request's
 * theme snapshot (the theme list is never hardcoded either).
 */
import type { JsonSchemaFormat } from "../_shared/openai.ts";

export interface ThemeSnapshotEntry {
  theme_id: string;
  label: string;
  position: number;
  /** What counts for this theme, in the editor's words (0036). Absent when none. */
  description?: string;
}

/**
 * One theme as the scorer reads it. Without a description the line is exactly
 * what it always was, so requests made before 0036 render byte for byte the
 * same. With one, it follows on its own indented line.
 */
export function renderTheme(t: ThemeSnapshotEntry): string {
  const line = `- ${t.theme_id} (${t.label})`;
  const description = t.description?.replace(/\s+/g, " ").trim();
  return description ? `${line}\n  What counts for this theme: ${description}` : line;
}

export interface ScoringPost {
  sourceName: string;
  postId: string;
  text: string;
}

/**
 * Render the request's stored template. Placeholders: {{DOMAIN}} (the editorial
 * scope), {{THEMES}} (the theme list), {{SOURCE}}, {{POST_ID}}, {{POST_TEXT}}.
 * Substitution is literal and done in ONE pass over the template, so a
 * replacement value is never scanned again: a post, or a theme description an
 * editor typed, that happens to contain "{{POST_TEXT}}" stays as written.
 *
 * `domain` comes from the request's own config_snapshot, like the themes: it is
 * the scope the post was scored under, pinned at request time. Templates from
 * before 0019 carry no {{DOMAIN}}, so passing it is harmless for them.
 */
export function buildScoringPrompt(
  template: string,
  post: ScoringPost,
  themes: ThemeSnapshotEntry[],
  domain: string,
): string {
  const values: Record<string, string> = {
    DOMAIN: domain,
    THEMES: themes.map(renderTheme).join("\n"),
    SOURCE: post.sourceName,
    POST_ID: post.postId,
    POST_TEXT: post.text,
  };
  return template.replace(/\{\{(DOMAIN|THEMES|SOURCE|POST_ID|POST_TEXT)\}\}/g, (_m, key: string) => values[key]);
}

/** Strict JSON schema for the Responses API — every theme_id is a required key. */
export function buildScoringSchema(themes: ThemeSnapshotEntry[]): JsonSchemaFormat {
  const themeProps: Record<string, unknown> = {};
  for (const t of themes) {
    themeProps[t.theme_id] = { type: "integer", minimum: 0, maximum: 100 };
  }
  return {
    name: "scoring_result",
    schema: {
      type: "object",
      properties: {
        theme_scores: {
          type: "object",
          properties: themeProps,
          required: themes.map((t) => t.theme_id),
          additionalProperties: false,
        },
        reason: { type: "string" },
      },
      required: ["theme_scores", "reason"],
      additionalProperties: false,
    },
  };
}
