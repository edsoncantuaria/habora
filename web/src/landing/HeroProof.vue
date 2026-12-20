<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { apportion } from "../../../src/domain";
import { t } from "../i18n";
import {
  money,
  moneyInput,
  parseMoney,
  ppmToPct,
  prefersReducedMotion,
} from "../ui";
import Counter from "./Counter.vue";

type Status = "paid" | "open" | "overdue";
interface Unit {
  id: string;
  label: string;
  fractionPpm: number;
  status: Status;
}
// Prédio de demonstração: 2 torres x 4 unidades, frações que somam 100%.
const units = ref<Unit[]>(
  (
    [
      ["A101", 140000, "paid"],
      ["A102", 140000, "paid"],
      ["A201", 120000, "open"],
      ["A202", 120000, "overdue"],
      ["B101", 130000, "open"],
      ["B102", 130000, "open"],
      ["B201", 110000, "open"],
      ["B202", 110000, "open"],
    ] as const
  ).map(([label, fractionPpm, status]) => ({
    id: label,
    label,
    fractionPpm,
    status,
  })),
);
const budgetText = ref("20.000,00");
const budget = computed(() => parseMoney(budgetText.value));
const shares = computed(() =>
  apportion(
    budget.value,
    units.value.map((u) => ({ unitId: u.id, fractionPpm: u.fractionPpm })),
  ),
);
const fee = (u: Unit) => shares.value.get(u.id) ?? 0;
const received = computed(() =>
  units.value
    .filter((u) => u.status === "paid")
    .reduce((sum, u) => sum + fee(u), 0),
);
const overdueCents = computed(() =>
  units.value
    .filter((u) => u.status === "overdue")
    .reduce((sum, u) => sum + fee(u), 0),
);
const percent = computed(() =>
  budget.value ? Math.round((received.value / budget.value) * 100) : 0,
);

function toggle(unit: Unit) {
  stopAuto();
  unit.status = unit.status === "paid" ? "open" : "paid";
}
function chipClass(status: Status) {
  return status === "paid" ? "ok" : status === "overdue" ? "error" : "warn";
}

// Autoplay: as unidades em aberto vão pagando até o usuário mexer.
let timer = 0;
function stopAuto() {
  window.clearInterval(timer);
}
onMounted(() => {
  if (prefersReducedMotion()) return;
  timer = window.setInterval(() => {
    const next = units.value.find((u) => u.status === "open");
    if (next) next.status = "paid";
    else stopAuto();
  }, 1100);
});
onBeforeUnmount(stopAuto);
</script>
<template>
  <div class="proof" :aria-label="t('previewTitle')">
    <div class="proof-head">
      <h2>{{ t("previewTitle") }}</h2>
      <span class="demo-tag">{{ t("demoTag") }}</span>
    </div>
    <label class="proof-budget">
      {{ t("monthBudget") }}
      <input
        v-model="budgetText"
        inputmode="decimal"
        @focus="stopAuto"
        @blur="budgetText = moneyInput(budget)"
      />
    </label>
    <div class="unit-map" role="group" :aria-label="t('proofMap')">
      <button
        v-for="unit in units"
        :key="unit.id"
        type="button"
        class="tile"
        :class="unit.status"
        :aria-pressed="unit.status === 'paid'"
        :aria-label="`${unit.label} · ${t(unit.status)} · ${money(fee(unit))}`"
        @click="toggle(unit)"
      >
        <span class="tile-lamp" />
        <strong>{{ unit.label }}</strong>
        <small>{{ money(fee(unit)) }}</small>
      </button>
    </div>
    <div class="proof-balance">
      <div>
        <span class="proof-label">{{ t("receivedLabel") }}</span>
        <strong class="proof-value">
          <Counter :value="received" :format="money" />
        </strong>
        <span class="proof-of">/ {{ money(budget) }}</span>
      </div>
      <div class="proof-bar" aria-hidden="true">
        <span :style="{ transform: `scaleX(${percent / 100})` }" />
      </div>
    </div>
    <div class="table-wrap proof-table">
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
          <tr v-for="unit in units" :key="unit.id">
            <td class="cell-main">{{ unit.label }}</td>
            <td class="num">{{ ppmToPct(unit.fractionPpm) }}%</td>
            <td class="num">{{ money(fee(unit)) }}</td>
            <td>
              <span class="chip" :class="chipClass(unit.status)">
                <span class="dot" />{{ t(unit.status) }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="overdueCents" class="hint proof-foot">
      {{ t("overdue") }}: {{ money(overdueCents) }} · {{ t("proofHint") }}
    </p>
    <p v-else class="hint proof-foot">{{ t("proofHint") }}</p>
  </div>
</template>
