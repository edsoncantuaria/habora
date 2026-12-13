<script setup lang="ts">
import Logo from "./components/Logo.vue";
import Picker from "./components/Picker.vue";
import { LOCALES, localeState, setLocale, t, type Locale } from "./i18n";
import { money } from "./ui";

const emit = defineEmits<{ register: []; login: [] }>();
const preview = [
  { unit: "A · 101", fraction: "1,25%", fee: 62500, status: "paid" },
  { unit: "A · 102", fraction: "1,25%", fee: 62500, status: "open" },
  { unit: "B · 201", fraction: "1,60%", fee: 80000, status: "overdue" },
  { unit: "B · 202", fraction: "1,60%", fee: 80000, status: "paid" },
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
      <span class="brand"><Logo /> Mevra</span>
      <span class="topbar-spacer" />
      <div class="locale-picker">
        <Picker
          :model-value="localeState.locale"
          :label="t('language')"
          :options="LOCALES"
          @update:model-value="(v: string) => setLocale(v as Locale)"
        />
      </div>
      <button type="button" class="btn ghost" @click="emit('login')">
        {{ t("login") }}
      </button>
    </div>

    <section class="hero">
      <p class="eyebrow">{{ t("tagline") }}</p>
      <h1>{{ t("heroTitle") }}</h1>
      <p>{{ t("heroBody") }}</p>
      <div class="hero-actions">
        <button type="button" class="btn primary" @click="emit('register')">
          {{ t("openAccount") }}
        </button>
        <button type="button" class="btn ghost" @click="emit('login')">
          {{ t("enterAccount") }}
        </button>
      </div>
    </section>

    <section class="landing-section">
      <h2>{{ t("previewTitle") }}</h2>
      <div class="panel table-wrap">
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
            <tr v-for="row in preview" :key="row.unit">
              <td class="cell-main">{{ row.unit }}</td>
              <td class="num">{{ row.fraction }}</td>
              <td class="num">{{ money(row.fee) }}</td>
              <td>
                <span
                  class="chip"
                  :class="
                    row.status === 'paid'
                      ? 'ok'
                      : row.status === 'overdue'
                        ? 'error'
                        : 'warn'
                  "
                >
                  <span class="dot" />{{ t(row.status) }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="landing-section">
      <h2>{{ t("howTitle") }}</h2>
      <div class="how-grid">
        <div v-for="n in [1, 2, 3, 4]" :key="n" class="how-item">
          <span class="step">{{ n }}</span>
          <h3>{{ t(`how${n}Title`) }}</h3>
          <p>{{ t(`how${n}Body`) }}</p>
        </div>
      </div>
    </section>

    <section class="landing-section">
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
    </section>
  </div>
</template>
