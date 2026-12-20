<script setup lang="ts">
import { computed, ref, type Component } from "vue";
import {
  CalendarCheck,
  Landmark,
  ReceiptText,
  ShieldCheck,
} from "lucide-vue-next";
import Logo from "./components/Logo.vue";
import LanguagePicker from "./components/LanguagePicker.vue";
import { localeState, setLocale, t, type Locale } from "./i18n";
import { money } from "./ui";

const emit = defineEmits<{ register: []; login: [] }>();

type Status = "paid" | "open" | "overdue";
interface Unit {
  unit: string;
  fraction: string;
  fee: number;
  status: Status;
}
// Rateio de demonstração: unidade, fração ideal, taxa e estado do mês.
const units = ref<Unit[]>([
  { unit: "A · 301", fraction: "1,60%", fee: 80000, status: "paid" },
  { unit: "A · 302", fraction: "1,60%", fee: 80000, status: "paid" },
  { unit: "B · 301", fraction: "1,85%", fee: 92500, status: "open" },
  { unit: "B · 302", fraction: "1,85%", fee: 92500, status: "paid" },
  { unit: "A · 201", fraction: "1,25%", fee: 62500, status: "paid" },
  { unit: "A · 202", fraction: "1,25%", fee: 62500, status: "overdue" },
  { unit: "B · 201", fraction: "1,60%", fee: 80000, status: "overdue" },
  { unit: "B · 202", fraction: "1,60%", fee: 80000, status: "paid" },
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

const features: { icon: Component; title: string; body: string }[] = [
  { icon: ReceiptText, title: "how1Title", body: "how1Body" },
  { icon: CalendarCheck, title: "how3Title", body: "how3Body" },
  { icon: ShieldCheck, title: "how2Title", body: "how2Body" },
  { icon: Landmark, title: "how4Title", body: "how4Body" },
];
const plans = [
  { name: "Essencial", priceCents: 14900, condos: 1, units: 60 },
  { name: "Profissional", priceCents: 34900, condos: 5, units: 400 },
  { name: "Administradora", priceCents: 74900, condos: 50, units: 5000 },
];
</script>
<template>
  <div class="landing">
    <div class="landing-bar">
      <span class="brand"><Logo /> Habora</span>
      <span class="topbar-spacer" />
      <LanguagePicker
        :value="localeState.locale"
        :label="t('language')"
        @change="(v: string) => setLocale(v as Locale)"
      />
      <button type="button" class="btn ghost" @click="emit('login')">
        {{ t("login") }}
      </button>
    </div>

    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow">{{ t("facadeEyebrow") }}</p>
        <h1>{{ t("heroTitle") }}</h1>
        <p>{{ t("facadeSub") }}</p>
        <div class="hero-actions">
          <button type="button" class="btn primary" @click="emit('register')">
            {{ t("openAccount") }}
          </button>
          <button type="button" class="btn ghost" @click="emit('login')">
            {{ t("enterAccount") }}
          </button>
        </div>
      </div>

      <div class="panel rateio" :aria-label="t('previewTitle')">
        <div class="rateio-head">
          <h2>{{ t("previewTitle") }}</h2>
          <span class="demo-tag">{{ t("demoTag") }}</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{{ t("unit") }}</th>
                <th class="num">{{ t("fraction") }}</th>
                <th class="num">{{ t("fee") }}</th>
                <th>{{ t("status") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="unit in units"
                :key="unit.unit"
                class="clickable"
                tabindex="0"
                :aria-label="`${unit.unit} · ${t(unit.status)} · ${money(unit.fee)}`"
                @click="cycle(unit)"
                @keydown.enter="cycle(unit)"
              >
                <td class="cell-main">{{ unit.unit }}</td>
                <td class="num">{{ unit.fraction }}</td>
                <td class="num">{{ money(unit.fee) }}</td>
                <td>
                  <span
                    class="chip"
                    :class="
                      unit.status === 'paid'
                        ? 'ok'
                        : unit.status === 'overdue'
                          ? 'error'
                          : 'warn'
                    "
                  >
                    <span class="dot" />{{ t(unit.status) }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="rateio-total">
          {{ t("receivedLabel") }}
          <strong>{{ money(received) }}</strong> / {{ money(total) }}
        </p>
        <p class="hint">{{ t("facadeHint") }}</p>
      </div>
    </section>

    <section class="landing-section" :aria-label="t('howTitle')">
      <h2>{{ t("howTitle") }}</h2>
      <div class="how-grid">
        <div v-for="f in features" :key="f.title" class="how-item">
          <component
            :is="f.icon"
            :size="17"
            class="how-icon"
            aria-hidden="true"
          />
          <h3>{{ t(f.title) }}</h3>
          <p>{{ t(f.body) }}</p>
        </div>
      </div>
    </section>

    <section class="landing-section plans">
      <h2>{{ t("plansTitle") }}</h2>
      <div class="plans-grid">
        <div v-for="plan in plans" :key="plan.name" class="plan-card">
          <h3>{{ plan.name }}</h3>
          <p class="plan-price">
            {{ money(plan.priceCents) }}<span>{{ t("perMonth") }}</span>
          </p>
          <p class="hint">
            {{ plan.condos }} {{ t("condosLimit") }} · {{ plan.units }}
            {{ t("unitsLimit") }}
          </p>
        </div>
      </div>
      <div class="hero-actions">
        <button type="button" class="btn primary" @click="emit('register')">
          {{ t("openAccount") }}
        </button>
      </div>
    </section>
  </div>
</template>
