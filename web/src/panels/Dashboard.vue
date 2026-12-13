<script setup lang="ts">
import { onMounted, ref } from "vue";
import { api } from "../api";
import { t } from "../i18n";
import { fail, isoToBr, money } from "../ui";

interface Dash {
  condos: number;
  units: number;
  residents: number;
  openFeesCents: number;
  openFeesCount: number;
  overdueCount: number;
  ticketsOpen: number;
  packagesWaiting: number;
  visitorsInside: number;
  monthReceivedCents: number;
  monthExpensesCents: number;
  nextAssembly: { title: string; heldOn: string; condoName: string } | null;
}
const emit = defineEmits<{ go: [string] }>();
const dash = ref<Dash | null>(null);
onMounted(async () => {
  try {
    dash.value = await api<Dash>("/api/dashboard");
  } catch (err) {
    fail(err);
  }
});
</script>
<template>
  <div v-if="dash" class="stack">
    <div v-if="dash.condos === 0" class="panel empty">
      <p>{{ t("noCondoYet") }}</p>
      <p style="margin-top: 12px">
        <button type="button" class="btn primary" @click="emit('go', 'condos')">
          {{ t("goCondos") }}
        </button>
      </p>
    </div>
    <div class="metrics">
      <div class="metric">
        <p class="label">{{ t("dashCondos") }}</p>
        <p class="value">{{ dash.condos }}</p>
      </div>
      <div class="metric">
        <p class="label">{{ t("dashUnits") }}</p>
        <p class="value">{{ dash.units }}</p>
      </div>
      <div class="metric">
        <p class="label">{{ t("dashResidents") }}</p>
        <p class="value">{{ dash.residents }}</p>
      </div>
      <div class="metric">
        <p class="label">{{ t("dashOpenFees") }}</p>
        <p class="value">{{ money(dash.openFeesCents) }}</p>
      </div>
      <div class="metric">
        <p class="label">{{ t("dashOverdue") }}</p>
        <p class="value accent">{{ dash.overdueCount }}</p>
      </div>
      <div class="metric">
        <p class="label">{{ t("dashTickets") }}</p>
        <p class="value">{{ dash.ticketsOpen }}</p>
      </div>
      <div class="metric">
        <p class="label">{{ t("dashPackages") }}</p>
        <p class="value">{{ dash.packagesWaiting }}</p>
      </div>
      <div class="metric">
        <p class="label">{{ t("dashVisitors") }}</p>
        <p class="value">{{ dash.visitorsInside }}</p>
      </div>
    </div>
    <div class="grid-2">
      <div class="panel panel-pad">
        <h2>{{ t("reportTitle") }}</h2>
        <dl class="kv" style="margin-top: 12px">
          <dt>{{ t("dashMonthReceived") }}</dt>
          <dd>{{ money(dash.monthReceivedCents) }}</dd>
          <dt>{{ t("dashMonthExpenses") }}</dt>
          <dd>{{ money(dash.monthExpensesCents) }}</dd>
          <dt>{{ t("monthBalance") }}</dt>
          <dd>
            {{ money(dash.monthReceivedCents - dash.monthExpensesCents) }}
          </dd>
        </dl>
      </div>
      <div class="panel panel-pad">
        <h2>{{ t("nextAssembly") }}</h2>
        <p v-if="dash.nextAssembly" style="margin-top: 12px">
          <strong>{{ dash.nextAssembly.title }}</strong><br />
          <span class="hint">
            {{ dash.nextAssembly.condoName }} ·
            {{ isoToBr(dash.nextAssembly.heldOn) }}
          </span>
        </p>
        <p v-else class="hint" style="margin-top: 12px">
          {{ t("emptyAssemblies") }}
        </p>
      </div>
    </div>
  </div>
  <p v-else class="hint">{{ t("loading") }}</p>
</template>
