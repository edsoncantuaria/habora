<script setup lang="ts">
import { computed, ref } from "vue";
import "./landing.css";
import Logo from "./components/Logo.vue";
import LanguagePicker from "./components/LanguagePicker.vue";
import Acts from "./landing/Acts.vue";
import Counter from "./landing/Counter.vue";
import HeroProof from "./landing/HeroProof.vue";
import RotatingText from "./landing/RotatingText.vue";
import { localeState, setLocale, t, type Locale } from "./i18n";
import { START_KEY, formatInt, money } from "./ui";

const emit = defineEmits<{ register: []; login: [] }>();
const condoName = ref("");
const words = computed(() => t("heroWords").split("|"));
const plans = [
  { name: "Essencial", priceCents: 14900, condos: 1, units: 60 },
  { name: "Profissional", priceCents: 34900, condos: 5, units: 400 },
  { name: "Administradora", priceCents: 74900, condos: 50, units: 5000 },
];
const numbers = [
  { value: 12, label: "n1" },
  { value: 3, label: "n2" },
  { value: 5000, label: "n3" },
  { value: 3, label: "n4" },
];
function start() {
  const name = condoName.value.trim();
  if (name) sessionStorage.setItem(START_KEY, name);
  emit("register");
}
</script>
<template>
  <div class="landing">
    <header class="hero">
      <div class="landing-bar">
        <span class="brand"><Logo :size="26" tone="rail" /> Habora</span>
        <span class="topbar-spacer" />
        <LanguagePicker
          :value="localeState.locale"
          :label="t('language')"
          @change="(v: string) => setLocale(v as Locale)"
        />
        <button type="button" class="btn ghost on-dark" @click="emit('login')">
          {{ t("enterAccount") }}
        </button>
      </div>
      <div class="hero-grid">
        <div class="hero-copy">
          <p class="eyebrow">{{ t("heroEyebrow") }}</p>
          <h1>
            {{ t("heroPre") }}
            <RotatingText :words="words" :suffix="t('heroPost')" />
          </h1>
          <p class="hero-sub">{{ t("heroSub") }}</p>
          <form class="start" @submit.prevent="start">
            <label>
              <span>{{ t("condoName") }}</span>
              <input
                v-model="condoName"
                maxlength="120"
                autocomplete="off"
                :placeholder="t('startPlaceholder')"
              />
            </label>
            <button type="submit" class="btn primary">
              {{ t("startCta") }}
            </button>
          </form>
          <p class="start-hint">{{ t("startHint") }}</p>
        </div>
        <HeroProof />
      </div>
    </header>

    <Acts />

    <section class="numbers" :aria-label="t('numbersTitle')">
      <div v-for="n in numbers" :key="n.label" class="number">
        <strong
          ><Counter :value="n.value" :format="formatInt" on-view
        /></strong>
        <span>{{ t(n.label) }}</span>
      </div>
    </section>

    <section class="plans-sec">
      <h2>{{ t("plansTitle") }}</h2>
      <div class="plans-grid">
        <div v-for="plan in plans" :key="plan.name" class="plan-card">
          <h3>{{ plan.name }}</h3>
          <p class="plan-price">
            {{ money(plan.priceCents) }}<span>{{ t("perMonth") }}</span>
          </p>
          <p class="hint">
            {{ plan.condos }} {{ t("condosLimit") }} ·
            {{ formatInt(plan.units) }} {{ t("unitsLimit") }}
          </p>
        </div>
      </div>
      <div class="plans-cta">
        <button type="button" class="btn primary" @click="start">
          {{ t("startCta") }}
        </button>
      </div>
    </section>
  </div>
</template>
