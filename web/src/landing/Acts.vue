<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, type Component } from "vue";
import { DoorOpen, QrCode, ReceiptText, Vote } from "lucide-vue-next";
import { t } from "../i18n";
import { formatInt, money, prefersReducedMotion } from "../ui";
import Counter from "./Counter.vue";

interface Act {
  key: string;
  icon: Component;
  value: number;
  format: (n: number) => string;
}
const pct = (n: number) => `${formatInt(n)}%`;
const acts: Act[] = [
  { key: "act1", icon: ReceiptText, value: 2000000, format: money },
  { key: "act2", icon: QrCode, value: 140000, format: money },
  { key: "act3", icon: Vote, value: 62, format: pct },
  { key: "act4", icon: DoorOpen, value: 620000, format: money },
];
const bars = [14, 14, 12, 12, 13, 13, 11, 11];

const cards = ref<HTMLElement[]>([]);
const seen = ref<Record<string, boolean>>({});
const STICK = 76;
const STEP = 16;
let frame = 0;
let observer: IntersectionObserver | null = null;

// ScrollStack: o ato anterior assenta (encolhe e escurece) conforme o próximo sobe.
function settle() {
  frame = 0;
  const vh = window.innerHeight;
  cards.value.forEach((card, i) => {
    const next = cards.value[i + 1];
    let p = 0;
    if (next) {
      const stuck = STICK + (i + 1) * STEP;
      p = (vh - next.getBoundingClientRect().top) / (vh - stuck);
    }
    card.style.setProperty("--settle", Math.min(1, Math.max(0, p)).toFixed(3));
  });
}
const onScroll = () => {
  if (!frame) frame = requestAnimationFrame(settle);
};
onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) seen.value[(e.target as HTMLElement).id] = true;
    },
    { threshold: 0.35 },
  );
  cards.value.forEach((card) => observer?.observe(card));
  if (prefersReducedMotion()) {
    for (const a of acts) seen.value[a.key] = true;
    return;
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  settle();
});
onBeforeUnmount(() => {
  window.removeEventListener("scroll", onScroll);
  cancelAnimationFrame(frame);
  observer?.disconnect();
});
</script>
<template>
  <section class="acts" :aria-label="t('actsTitle')">
    <div class="acts-head">
      <p class="eyebrow">{{ t("actsEyebrow") }}</p>
      <h2>{{ t("actsTitle") }}</h2>
    </div>
    <div class="acts-stack">
      <article
        v-for="(act, i) in acts"
        :id="act.key"
        :key="act.key"
        :ref="(el) => (cards[i] = el as HTMLElement)"
        class="act"
        :class="{ seen: seen[act.key] }"
        :style="{ '--i': i }"
      >
        <div class="act-copy">
          <p class="act-tag">
            <component :is="act.icon" :size="15" aria-hidden="true" />
            {{ t(`${act.key}Tag`) }}
          </p>
          <h3>{{ t(`${act.key}Title`) }}</h3>
          <p>{{ t(`${act.key}Body`) }}</p>
        </div>
        <div class="act-visual">
          <p class="act-stat">
            <Counter :value="act.value" :format="act.format" on-view />
          </p>
          <p class="act-stat-label">
            {{ t(`${act.key}Stat`) }} · {{ t("demoTag") }}
          </p>
          <div v-if="act.key === 'act1'" class="viz-bars" aria-hidden="true">
            <span
              v-for="(h, n) in bars"
              :key="n"
              :style="{ height: `${h * 6}px`, transitionDelay: `${n * 50}ms` }"
            />
          </div>
          <div
            v-else-if="act.key === 'act2'"
            class="viz-pay"
            aria-hidden="true"
          >
            <span class="viz-code">BR.GOV.BCB.PIX · 14,00%</span>
            <span class="viz-track"><span class="viz-fill half" /></span>
          </div>
          <div
            v-else-if="act.key === 'act3'"
            class="viz-vote"
            aria-hidden="true"
          >
            <span class="v-yes" />
            <span class="v-no" />
            <span class="v-abs" />
          </div>
          <ul v-else class="viz-log" aria-hidden="true">
            <li>{{ t("act4Row1") }}</li>
            <li>{{ t("act4Row2") }}</li>
            <li>{{ t("act4Row3") }}</li>
          </ul>
        </div>
      </article>
    </div>
  </section>
</template>
