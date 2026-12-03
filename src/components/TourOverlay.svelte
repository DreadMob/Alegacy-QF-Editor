<script lang="ts">
  import { ArrowLeft, ArrowRight, X, Check, MousePointerClick, Lightbulb } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import type { GuideStep } from "../lib/guides";

  interface Props {
    steps: GuideStep[];
    index: number;
    lang: Lang;
    onStep: (i: number) => void;
    onEnd: () => void;
  }
  let { steps, index, lang, onStep, onEnd }: Props = $props();

  let step = $derived(steps[index]);
  let rect = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  let tipPos = $state<{ x: number; y: number; below: boolean }>({ x: 0, y: 0, below: true });
  let vw = $state(0), vh = $state(0);
  let clickedOnce = $state(false);

  const PAD = 6;

  let retries = 0;
  function findTarget() {
    if (!step) { rect = null; return; }
    vw = window.innerWidth; vh = window.innerHeight;
    let sel = step.selector || '[data-tour="main-content"]';
    let el = document.querySelector(sel) as HTMLElement | null;
    if (!el && retries < 10) { retries++; setTimeout(findTarget, 120); return; }
    if (!el) {
      sel = '[data-tour="main-content"]';
      el = document.querySelector(sel) as HTMLElement | null;
      if (!el) { rect = null; return; }
    }
    el.scrollIntoView({ block: "nearest", behavior: "instant" as ScrollBehavior });
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) { if (retries++ < 10) setTimeout(findTarget, 120); return; }
    rect = { x: r.x - PAD, y: r.y - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 };

    const tipH = 240, tipW = 360;
    const below = r.bottom + PAD + tipH < window.innerHeight;
    let x = r.left + r.width / 2 - tipW / 2;
    x = Math.max(12, Math.min(x, window.innerWidth - tipW - 12));
    tipPos = { x, y: below ? r.bottom + PAD + 8 : Math.max(12, r.top - PAD - tipH - 8), below };
  }

  $effect(() => {
    step; index;
    rect = null; retries = 0; clickedOnce = false;
    findTarget();
  });

  $effect(() => {
    const h = () => findTarget();
    window.addEventListener("resize", h);
    window.addEventListener("scroll", h, true);
    return () => { window.removeEventListener("resize", h); window.removeEventListener("scroll", h, true); };
  });

  // waitForClick: a real click on the highlighted element advances the step
  $effect(() => {
    if (!step?.waitForClick) return;
    const handler = (e: MouseEvent) => {
      const sel = step.selector;
      if (!sel) return;
      const el = document.querySelector(sel) as HTMLElement | null;
      if (!el) return;
      if (e.target instanceof Node && el.contains(e.target)) {
        clickedOnce = true;
        setTimeout(() => { if (steps[index] === step) next(); }, 250);
      }
    };
    document.addEventListener("click", handler, true);
    return () => document.removeEventListener("click", handler, true);
  });

  function next() { index >= steps.length - 1 ? onEnd() : onStep(index + 1); }
  function prev() { if (index > 0) onStep(index - 1); }

  function keydown(e: KeyboardEvent) {
    if (e.key === "Escape") { e.preventDefault(); onEnd(); }
    if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
  }
</script>

<svelte:window onkeydown={keydown} />

{#if step}
  <!-- dim backdrop: 4 rects so the highlighted element stays clickable -->
  {#if rect}
    <div class="fixed z-[110] pointer-events-auto" style="left:0;top:0;width:{vw}px;height:{rect.y}px;background:rgba(0,0,0,0.65)"></div>
    <div class="fixed z-[110]" style="left:0;top:{rect.y}px;width:{rect.x}px;height:{rect.h}px;background:rgba(0,0,0,0.65)"></div>
    <div class="fixed z-[110]" style="left:{rect.x + rect.w}px;top:{rect.y}px;width:{Math.max(0, vw - rect.x - rect.w)}px;height:{rect.h}px;background:rgba(0,0,0,0.65)"></div>
    <div class="fixed z-[110]" style="left:0;top:{rect.y + rect.h}px;width:{vw}px;height:{Math.max(0, vh - rect.y - rect.h)}px;background:rgba(0,0,0,0.65)"></div>
    <!-- spotlight ring: visual only, clicks pass through -->
    <div class="fixed z-[111] pointer-events-none transition-all duration-200 rounded-lg border-2 {step.waitForClick && !clickedOnce ? 'border-emerald-400 animate-pulse' : 'border-amber-400'}"
      style="left:{rect.x}px; top:{rect.y}px; width:{rect.w}px; height:{rect.h}px; box-shadow: 0 0 18px {step.waitForClick ? 'rgba(52,211,153,0.45)' : 'rgba(251,191,36,0.35)'};">
    </div>
  {:else}
    <button type="button" class="fixed inset-0 z-[110] bg-black/65 cursor-default border-0 p-0" onclick={onEnd} aria-label={t("guide.finish", lang)}></button>
  {/if}

  <!-- tooltip -->
  <div class="fixed z-[115] w-[360px] bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl p-4"
    style="left:{tipPos.x}px; top:{tipPos.y}px;">
    <div class="flex items-start justify-between gap-2 mb-1.5">
      <h3 class="text-sm font-semibold text-zinc-100">{step.title[lang]}</h3>
      <button onclick={onEnd} class="text-zinc-600 hover:text-zinc-300 shrink-0"><X size={14} /></button>
    </div>
    <p class="text-xs text-zinc-400 leading-relaxed whitespace-pre-line">{step.body[lang]}</p>

    {#if step.task}
      <div class="mt-2.5 flex gap-2 bg-emerald-500/10 border border-emerald-500/30 rounded-md px-3 py-2">
        <MousePointerClick size={14} class="text-emerald-400 shrink-0 mt-px" />
        <div>
          <div class="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider">{t("guide.yourTask", lang)}</div>
          <p class="text-xs text-emerald-200/90 leading-relaxed">{step.task[lang]}</p>
        </div>
      </div>
    {/if}
    {#if step.tip}
      <div class="mt-2 flex gap-1.5 bg-amber-500/5 border border-amber-500/20 rounded-md px-2.5 py-1.5">
        <Lightbulb size={11} class="text-amber-400 shrink-0 mt-px" />
        <p class="text-[10px] text-amber-200/80 leading-relaxed">{step.tip[lang]}</p>
      </div>
    {/if}

    <div class="flex items-center justify-between mt-3.5">
      <span class="text-[10px] text-zinc-600 font-mono">{index + 1}/{steps.length}</span>
      <div class="flex gap-1.5">
        <button onclick={prev} disabled={index === 0} class="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium {index === 0 ? 'text-zinc-700' : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'} transition-colors">
          <ArrowLeft size={11} /> {t("guide.back", lang)}
        </button>
        <button onclick={next} class="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium {step.waitForClick ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400' : 'bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300'} transition-colors" title={step.waitForClick ? t("guide.orClick", lang) : ""}>
          {index === steps.length - 1 ? t("guide.finish", lang) : t("guide.next", lang)}
          {#if index === steps.length - 1}<Check size={11} />{:else}<ArrowRight size={11} />{/if}
        </button>
      </div>
    </div>
  </div>
{/if}
