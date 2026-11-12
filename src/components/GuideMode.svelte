<script lang="ts">
  import { Package, ScrollText, Users, Sword, Skull, Languages, Trophy, ArrowLeft, ArrowRight, Check, ExternalLink, BookOpen, Play, Lightbulb } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import { GUIDES, type Guide, type GuideTargetView } from "../lib/guides";

  interface Props {
    lang: Lang;
    onNavigate: (view: string) => void;
    onStartTour?: (guide: Guide, step?: number) => void;
  }
  let { lang, onNavigate, onStartTour }: Props = $props();

  const icons: Record<string, any> = {
    package: Package, scroll: ScrollText, users: Users, sword: Sword,
    skull: Skull, languages: Languages, trophy: Trophy,
  };

  let activeGuideId = $state<string | null>(localStorage.getItem("alegacy-guide-id"));
  let stepIndex = $state(Number(localStorage.getItem("alegacy-guide-step")) || 0);
  let completedGuides = $state<Set<string>>(new Set(JSON.parse(localStorage.getItem("alegacy-guide-done") || "[]")));

  let activeGuide = $derived(GUIDES.find(g => g.id === activeGuideId) || null);
  let step = $derived(activeGuide ? activeGuide.steps[Math.min(stepIndex, activeGuide.steps.length - 1)] : null);

  function openGuide(g: Guide) {
    activeGuideId = g.id;
    stepIndex = 0;
    localStorage.setItem("alegacy-guide-id", g.id);
    localStorage.setItem("alegacy-guide-step", "0");
  }

  function backToList() {
    activeGuideId = null;
    localStorage.removeItem("alegacy-guide-id");
  }

  function goStep(i: number) {
    if (!activeGuide) return;
    stepIndex = Math.max(0, Math.min(i, activeGuide.steps.length - 1));
    localStorage.setItem("alegacy-guide-step", String(stepIndex));
  }

  function next() {
    if (!activeGuide) return;
    if (stepIndex >= activeGuide.steps.length - 1) {
      const done = new Set(completedGuides);
      done.add(activeGuide.id);
      completedGuides = done;
      localStorage.setItem("alegacy-guide-done", JSON.stringify([...done]));
      backToList();
      return;
    }
    goStep(stepIndex + 1);
  }

  function prev() { goStep(stepIndex - 1); }

  function goToEditor(view: GuideTargetView) {
    onNavigate(view);
  }
</script>

<div class="h-full overflow-y-auto p-8">
  <div class="max-w-3xl mx-auto">
    {#if !activeGuide}
      <!-- Guide picker -->
      <div class="mb-6">
        <div class="flex items-center gap-2.5 mb-1">
          <BookOpen size={20} class="text-amber-400" />
          <h1 class="text-lg font-semibold text-zinc-100">{t("guide.title", lang)}</h1>
        </div>
        <p class="text-sm text-zinc-500">{t("guide.subtitle", lang)}</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {#each GUIDES as g}
          {@const Icon = icons[g.icon] || BookOpen}
          <button
            onclick={() => openGuide(g)}
            class="text-left bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800 hover:border-amber-500/40 rounded-xl p-4 transition-colors group"
          >
            <div class="flex items-center gap-2.5 mb-2">
              <div class="w-8 h-8 rounded-lg bg-zinc-800 group-hover:bg-amber-500/15 flex items-center justify-center shrink-0">
                <Icon size={15} class="text-zinc-400 group-hover:text-amber-400" />
              </div>
              <div class="flex-1 min-w-0">
                <div class="text-sm font-medium text-zinc-200 group-hover:text-amber-100 truncate">{g.title[lang]}</div>
                <div class="text-[10px] text-zinc-600 uppercase tracking-wider">{g.level[lang]}</div>
              </div>
              {#if completedGuides.has(g.id)}
                <Check size={14} class="text-emerald-400 shrink-0" />
              {/if}
            </div>
            <p class="text-xs text-zinc-500 leading-relaxed">{g.desc[lang]}</p>
            <div class="mt-2 flex items-center justify-between">
              <span class="text-[10px] text-zinc-600">{g.steps.length} {t("guide.steps", lang)}</span>
              {#if onStartTour}
                <span
                  role="button" tabindex="0"
                  onclick={(e) => { e.stopPropagation(); onStartTour(g, 0); }}
                  onkeydown={(e) => { if (e.key === "Enter") { e.stopPropagation(); onStartTour(g, 0); } }}
                  class="flex items-center gap-1 text-[10px] font-medium text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded px-2 py-0.5 transition-colors"
                >
                  <Play size={9} /> {t("guide.startTour", lang)}
                </span>
              {/if}
            </div>
          </button>
        {/each}
      </div>
    {:else if step}
      <!-- Stepper -->
      <div class="mb-5">
        <button onclick={backToList} class="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 mb-3 transition-colors">
          <ArrowLeft size={13} /> {t("guide.allGuides", lang)}
        </button>
        <h1 class="text-lg font-semibold text-zinc-100">{activeGuide.title[lang]}</h1>
        <div class="text-[10px] text-zinc-600 uppercase tracking-wider mt-0.5">{activeGuide.level[lang]}</div>
      </div>

      <!-- Step dots -->
      <div class="flex items-center gap-1.5 mb-6">
        {#each activeGuide.steps as s, i}
          <button
            onclick={() => goStep(i)}
            class="h-1.5 rounded-full transition-all {i === stepIndex ? 'w-6 bg-amber-400' : i < stepIndex ? 'w-3 bg-emerald-500/60' : 'w-3 bg-zinc-800 hover:bg-zinc-700'}"
            title={s.title[lang]}
          ></button>
        {/each}
        <span class="ml-2 text-[10px] text-zinc-600 font-mono">{stepIndex + 1}/{activeGuide.steps.length}</span>
      </div>

      <!-- Step card -->
      <div class="bg-zinc-900/60 border border-zinc-800 rounded-xl p-6">
        <h2 class="text-base font-semibold text-zinc-100 mb-3">{step.title[lang]}</h2>
        <p class="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">{step.body[lang]}</p>

        {#if step.tip}
          <div class="mt-4 flex gap-2 bg-amber-500/5 border border-amber-500/20 rounded-lg px-3.5 py-2.5">
            <Lightbulb size={13} class="text-amber-400 shrink-0 mt-0.5" />
            <p class="text-xs text-amber-200/80 leading-relaxed">{step.tip[lang]}</p>
          </div>
        {/if}

        <div class="mt-4 flex items-center gap-2">
          {#if step.view}
            <button
              onclick={() => goToEditor(step.view!)}
              class="flex items-center gap-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors"
            >
              <ExternalLink size={13} />
              {t("guide.openEditor", lang)}
            </button>
          {/if}
          {#if onStartTour && activeGuide}
            <button
              onclick={() => onStartTour(activeGuide!, stepIndex)}
              class="flex items-center gap-2 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors"
            >
              <Play size={13} />
              {t("guide.showMe", lang)}
            </button>
          {/if}
        </div>
      </div>

      <!-- Nav -->
      <div class="flex items-center justify-between mt-5">
        <button
          onclick={prev}
          disabled={stepIndex === 0}
          class="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors {stepIndex === 0 ? 'text-zinc-700 cursor-default' : 'bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300'}"
        >
          <ArrowLeft size={13} /> {t("guide.back", lang)}
        </button>
        <button
          onclick={next}
          class="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 transition-colors"
        >
          {stepIndex === activeGuide.steps.length - 1 ? t("guide.finish", lang) : t("guide.next", lang)} <ArrowRight size={13} />
        </button>
      </div>
    {/if}
  </div>
</div>
