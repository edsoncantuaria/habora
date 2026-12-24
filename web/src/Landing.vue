<script setup lang="ts">
import { computed, ref } from "vue";
import "./landing.css";
import Logo from "./components/Logo.vue";
import LanguagePicker from "./components/LanguagePicker.vue";
import { localeState, setLocale, t, type Locale } from "./i18n";
import { START_KEY, money } from "./ui";

const emit = defineEmits<{ register: []; login: [] }>();

type Status = "paid" | "open" | "overdue";
interface Unit {
  unit: string;
  fraction: string;
  fee: number;
  status: Status;
}
// Fachada de demonstração: cada janela é uma unidade com a taxa do mês.
const units = ref<Unit[]>([
  { unit: "A · 301", fraction: "1,60%", fee: 80000, status: "paid" },
  { unit: "A · 302", fraction: "1,60%", fee: 80000, status: "paid" },
  { unit: "B · 301", fraction: "1,85%", fee: 92500, status: "open" },
  { unit: "B · 302", fraction: "1,85%", fee: 92500, status: "paid" },
  { unit: "A · 201", fraction: "1,25%", fee: 62500, status: "paid" },
  { unit: "A · 202", fraction: "1,25%", fee: 62500, status: "overdue" },
  { unit: "B · 201", fraction: "1,60%", fee: 80000, status: "overdue" },
  { unit: "B · 202", fraction: "1,60%", fee: 80000, status: "paid" },
  { unit: "A · 101", fraction: "1,25%", fee: 62500, status: "paid" },
  { unit: "A · 102", fraction: "1,25%", fee: 62500, status: "open" },
  { unit: "B · 101", fraction: "1,40%", fee: 70000, status: "paid" },
  { unit: "B · 102", fraction: "1,40%", fee: 70000, status: "open" },
]);
const received = computed(() =>
  units.value
    .filter((u) => u.status === "paid")
    .reduce((sum, u) => sum + u.fee, 0),
);
const total = computed(() => units.value.reduce((sum, u) => sum + u.fee, 0));
function cycle(unit: Unit) {
  unit.status =
    unit.status === "paid"
      ? "open"
      : unit.status === "open"
        ? "overdue"
        : "paid";
}
const statusIcon: Record<Status, string> = {
  paid: "✓",
  open: "◐",
  overdue: "!",
};

// Navegação por andares: térreo, rateio, assembleia e cobertura.
const floor = ref(1);
const floors = [
  { n: 0, label: "floor0", title: "how3Title", body: "how3Body" },
  { n: 1, label: "floor1", title: "how1Title", body: "how1Body" },
  { n: 2, label: "floor2", title: "how2Title", body: "how2Body" },
  { n: 3, label: "floor3", title: "how4Title", body: "how4Body" },
];
const plans = [
  { name: "Essencial", priceCents: 14900, condos: 1, units: 60 },
  { name: "Profissional", priceCents: 34900, condos: 5, units: 400 },
  { name: "Administradora", priceCents: 74900, condos: 50, units: 5000 },
];

const condoName = ref("");
function start() {
  const name = condoName.value.trim();
  if (name) sessionStorage.setItem(START_KEY, name);
  emit("register");
}
</script>
<template>
  <div class="landing">
    <div class="landing-wrap">
      <div class="landing-bar">
        <span class="brand"><Logo :size="26" tone="rail" /> Habora</span>
        <span class="topbar-spacer" />
        <div class="locale-picker">
          <LanguagePicker
            :value="localeState.locale"
            :label="t('language')"
            @change="(v: string) => setLocale(v as Locale)"
          />
        </div>
        <button type="button" class="btn ghost light" @click="emit('login')">
          {{ t("login") }}
        </button>
      </div>

      <section class="hero">
        <p class="eyebrow">{{ t("facadeEyebrow") }}</p>
        <h1>{{ t("heroTitle") }}</h1>
        <p class="hero-sub">{{ t("facadeSub") }}</p>
        <form class="hero-start" @submit.prevent="start">
          <label class="hero-condo">
            <span>{{ t("condoName") }}</span>
            <input
              v-model="condoName"
              maxlength="120"
              autocomplete="off"
              :placeholder="t('startPlaceholder')"
            />
          </label>
          <div class="hero-actions">
            <button type="submit" class="btn primary">
              {{ t("openAccount") }}
            </button>
            <button
              type="button"
              class="btn ghost light"
              @click="emit('login')"
            >
              {{ t("enterAccount") }}
            </button>
          </div>
          <p class="hero-start-hint">{{ t("startHint") }}</p>
        </form>
      </section>

      <section class="facade" :aria-label="t('previewTitle')">
        <div class="facade-head">
          <h2>{{ t("previewTitle") }}</h2>
          <p class="facade-total">
            {{ t("receivedLabel") }} <b>{{ money(received) }}</b> /
            {{ money(total) }}
            <span class="demo-tag">{{ t("demoTag") }}</span>
          </p>
        </div>
        <div class="building">
          <div class="roof" aria-hidden="true">
            <span></span><span></span><span></span>
          </div>
          <div class="windows">
            <button
              v-for="unit in units"
              :key="unit.unit"
              type="button"
              class="window"
              :class="unit.status"
              :aria-label="`${unit.unit} · ${t(unit.status)} · ${money(unit.fee)}`"
              @click="cycle(unit)"
            >
              <span class="win-unit">{{ unit.unit }}</span>
              <span class="win-fee">{{ money(unit.fee) }}</span>
              <span class="win-status">
                {{ statusIcon[unit.status] }} {{ t(unit.status) }} ·
                {{ unit.fraction }}
              </span>
            </button>
          </div>
          <div class="ground" aria-hidden="true">
            <span class="door"></span>
            <span class="gate-label">{{ t("floor0") }}</span>
          </div>
        </div>
        <p class="facade-hint">{{ t("facadeHint") }}</p>
      </section>

      <section class="floors" :aria-label="t('howTitle')">
        <div class="elevator" role="tablist" :aria-label="t('howTitle')">
          <button
            v-for="f in [...floors].reverse()"
            :key="f.n"
            type="button"
            role="tab"
            class="floor-btn"
            :class="{ active: floor === f.n }"
            :aria-selected="floor === f.n"
            @click="floor = f.n"
          >
            <span class="floor-n">{{ f.n === 0 ? "T" : f.n }}</span>
            {{ t(f.label) }}
          </button>
        </div>
        <div class="floor-panel" :key="floor">
          <p class="eyebrow">{{ t(floors[floor].label) }}</p>
          <h2>{{ t(floors[floor].title) }}</h2>
          <p>{{ t(floors[floor].body) }}</p>
        </div>
      </section>

      <section class="landing-section plans">
        <h2>{{ t("plansTitle") }}</h2>
        <div v-for="plan in plans" :key="plan.name" class="plan-line">
          <h3>{{ plan.name }}</h3>
          <p class="hint">
            {{ plan.condos }} {{ t("condosLimit") }} ·
            {{ plan.units.toLocaleString(localeState.locale) }}
            {{ t("unitsLimit") }}
          </p>
          <p class="plan-price">
            {{ money(plan.priceCents) }}<span>{{ t("perMonth") }}</span>
          </p>
        </div>
        <div class="hero-actions">
          <button type="button" class="btn primary" @click="start">
            {{ t("openAccount") }}
          </button>
        </div>
      </section>
    </div>
  </div>
</template>
