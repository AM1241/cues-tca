/**
 * Turning an approved carousel into downloadable PNG slides.
 *
 * Two variants, and the difference is only where the background comes from:
 *
 *   'flat'  — drawn entirely by lib/slides.ts. Free, instant, offline.
 *   'image' — one gpt-image background per slide from the `slide-images` Edge
 *             Function, composited under the same drawn text.
 *
 * In BOTH cases the words are drawn from the approved output by our own code.
 * Nothing ever asks a model to render the copy; see the header of lib/slides.ts
 * for why that distinction is the whole design.
 *
 * This module renders ONE slide at a time and hands back the bytes. It does not
 * download anything and does not loop over the carousel — the caller does both,
 * so that generated slides can be shown on screen and only downloaded once the
 * operator has actually looked at them. The first version downloaded as it
 * generated, which meant paying for an image and finding out whether it was any
 * good afterwards, in the Downloads folder.
 */
import { supabase } from './supabase'
import type { CarouselOutput, CarouselSlide } from '../components/generation'
import {
  CUES_TEMPLATE,
  CUES_THEME,
  DEFAULT_THEME,
  TCA_TEMPLATE,
  TEMPLATE_THEME,
  renderSlidePng,
  slideDimensions,
  type SlideTheme,
  type SlideVariant,
  type TemplateSpec,
} from './slides'
import templateUrl from '../assets/carousel-template-tca.png'
import cuesCoverUrl from '../assets/carousel-template-cues-cover.png'
import cuesSlideUrl from '../assets/carousel-template-cues-slide.png'

/**
 * The two designed templates the editor can pick under "Designed template".
 *
 * 'cues' is the default: the backgrounds Tecnoalimenti asked for on
 * 2026-12-10, a cover and one for every other slide. 'tca' is the earlier
 * Tecnoalimenti artwork, kept as the alternative at the operator's request.
 * The screen shows them as pictures only; `label` is for screen readers and
 * deliberately names neither organisation (operator, 2026-12-16).
 */
export type TemplateDesign = 'cues' | 'tca'

export const DEFAULT_DESIGN: TemplateDesign = 'cues'

type DesignDef = {
  label: string
  /** Shown as the picture to click. */
  thumbUrl: string
  coverUrl: string
  slideUrl: string
  spec: TemplateSpec
  theme: SlideTheme
}

export const TEMPLATE_DESIGNS: Record<TemplateDesign, DesignDef> = {
  cues: { label: 'Design 1', thumbUrl: cuesCoverUrl, coverUrl: cuesCoverUrl, slideUrl: cuesSlideUrl, spec: CUES_TEMPLATE, theme: CUES_THEME },
  tca: { label: 'Design 2', thumbUrl: templateUrl, coverUrl: templateUrl, slideUrl: templateUrl, spec: TCA_TEMPLATE, theme: TEMPLATE_THEME },
}

/**
 * Template artwork, decoded once per file and reused.
 *
 * Bundled rather than fetched at runtime: it is a fixed part of the design, so
 * a slide must never depend on a network round trip — and Vite fingerprints it,
 * so the browser caches it for as long as the file is unchanged.
 *
 * A failure here is deliberately not fatal. `renderSlidePng` falls back to the
 * old gradient when no template arrives, which degrades a slide instead of
 * breaking the only screen that produces anything publishable.
 */
const artworkCache = new Map<string, Promise<HTMLImageElement | null>>()

function loadArtwork(url: string): Promise<HTMLImageElement | null> {
  let p = artworkCache.get(url)
  if (!p) {
    p = (async () => {
      try {
        const img = new Image()
        img.src = url
        await img.decode()
        return img
      } catch {
        return null
      }
    })()
    artworkCache.set(url, p)
  }
  return p
}

/** The artwork for one slide of a design: the cover on slide 1, the other background after it. */
export function loadCarouselTemplate(design: TemplateDesign, position: number): Promise<HTMLImageElement | null> {
  const d = TEMPLATE_DESIGNS[design]
  return loadArtwork(position === 1 ? d.coverUrl : d.slideUrl)
}

/** What a given variant renders at, for laying the preview out before it exists. */
export function variantDimensions(variant: SlideVariant, design: TemplateDesign = DEFAULT_DESIGN) {
  return slideDimensions({
    templateImage: variant === 'flat' ? ({} as CanvasImageSource) : null,
    template: TEMPLATE_DESIGNS[design].spec,
  })
}
import { functionErrorMessage } from './functionError'

export type SlideQuality = 'low' | 'medium' | 'high'

export class SlideImageError extends Error {
  // Declared and assigned rather than a constructor parameter property: the
  // frontend tsconfig sets `erasableSyntaxOnly`, which rules those out.
  readonly position: number

  constructor(position: number, message: string) {
    super(message)
    this.name = 'SlideImageError'
    this.position = position
  }
}

/** base64 (jpeg from the API) -> a decoded image the canvas can draw. */
async function decodeBase64Image(b64: string, mime: string): Promise<HTMLImageElement> {
  const img = new Image()
  img.src = `data:${mime};base64,${b64}`
  await img.decode()
  return img
}

/**
 * One background for one slide. Deliberately one request per slide rather than
 * a batch: generation takes tens of seconds, so a whole-carousel call would
 * outlive any sensible function timeout and lose every image when it tripped.
 * See supabase/functions/slide-images/index.ts.
 */
export async function fetchSlideBackground(
  slide: CarouselSlide,
  quality: SlideQuality,
): Promise<HTMLImageElement> {
  const { data: sessionData } = await supabase.auth.getSession()
  const token = sessionData.session?.access_token

  const { data, error } = await supabase.functions.invoke('slide-images', {
    body: { position: slide.position, heading: slide.heading, body: slide.body, quality },
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })

  if (error) {
    throw new SlideImageError(
      slide.position,
      await functionErrorMessage(error, 'the image request failed'),
    )
  }
  const payload = data as { ok?: boolean; error?: string; image_b64?: string; output_format?: string }
  if (!payload?.ok || !payload.image_b64) {
    throw new SlideImageError(slide.position, payload?.error || 'no image was returned')
  }

  return await decodeBase64Image(
    payload.image_b64,
    payload.output_format === 'png' ? 'image/png' : 'image/jpeg',
  )
}

export type RenderSlideOptions = {
  variant: SlideVariant
  /** Which designed template a 'flat' slide is drawn on. Defaults to DEFAULT_DESIGN. */
  design?: TemplateDesign
  quality?: SlideQuality
  brand?: string
  /**
   * A background already fetched for this slide. Passing one re-renders without
   * spending anything again — which is what makes "change the wording and see
   * it on the same picture" free, and what a retry of a FAILED slide must not
   * accidentally bypass.
   */
  background?: HTMLImageElement | null
}

/** Renders one slide to PNG bytes, fetching its background first when needed. */
export async function renderOneSlide(
  carousel: CarouselOutput,
  slide: CarouselSlide,
  opts: RenderSlideOptions,
): Promise<{ blob: Blob; background: HTMLImageElement | null }> {
  const total = carousel.slides.length
  let background = opts.background ?? null

  if (opts.variant === 'image' && !background) {
    background = await fetchSlideBackground(slide, opts.quality ?? 'low')
  }

  // A designed template is light artwork (CUES square, or TCA's 4:5); the AI
  // variant keeps the dark square design it was built for.
  const isTemplate = opts.variant === 'flat'
  const design = TEMPLATE_DESIGNS[opts.design ?? DEFAULT_DESIGN]
  const templateImage = isTemplate ? await loadCarouselTemplate(opts.design ?? DEFAULT_DESIGN, slide.position) : null

  const blob = await renderSlidePng({
    slide,
    total,
    publicationTitle: carousel.title,
    brand: opts.brand ?? 'CUES',
    variant: opts.variant,
    theme: isTemplate && templateImage ? design.theme : DEFAULT_THEME,
    background,
    templateImage,
    template: design.spec,
  })

  return { blob, background }
}

/**
 * Browsers throttle rapid programmatic downloads, and Chrome prompts once a
 * page starts several in a row. A short gap between them is the difference
 * between seven files arriving and two arriving with a blocked-downloads icon
 * the operator never notices.
 */
export const DOWNLOAD_GAP_MS = 300

export function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}
