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
    <template v-else>
      <div class="page-head dash-head">
        <h1>{{ t("todayTitle") }}</h1>
        <span class="spacer" />
        <button type="button" class="btn primary" @click="emit('go', 'fees')">
          {{ dash.openFeesCount ? t("seeFees") : t("generateFees") }}
        </button>
      </div>
      <p class="hint summary-line">
        {{ t("dashCondos") }} {{ dash.condos }} · {{ t("dashUnits") }}
        {{ dash.units }} · {{ t("dashResidents") }} {{ dash.residents }} ·
        {{ t("dashOpenFees") }} {{ money(dash.openFeesCents) }}
      </p>
      <div
        v-if="
          dash.overdueCount ||
          dash.ticketsOpen ||
          dash.packagesWaiting ||
          dash.visitorsInside
        "
        class="exception-row"
      >
        <button
          v-if="dash.overdueCount"
          type="button"
          class="exception-chip"
          @click="emit('go', 'fees')"
        >
          <span class="dot error" />{{ t("dashOverdue") }} ·
          {{ dash.overdueCount }}
        </button>
        <button
          v-if="dash.ticketsOpen"
          type="button"
          class="exception-chip"
          @click="emit('go', 'tickets')"
        >
          <span class="dot warn" />{{ t("dashTickets") }} ·
          {{ dash.ticketsOpen }}
        </button>
        <button
          v-if="dash.packagesWaiting"
          type="button"
          class="exception-chip"
          @click="emit('go', 'gate')"
        >
          <span class="dot warn" />{{ t("dashPackages") }} ·
          {{ dash.packagesWaiting }}
        </button>
        <button
          v-if="dash.visitorsInside"
          type="button"
          class="exception-chip"
          @click="emit('go', 'gate')"
        >
          <span class="dot" />{{ t("dashVisitors") }} ·
          {{ dash.visitorsInside }}
        </button>
      </div>
      <p v-else class="hint">{{ t("todayEmpty") }}</p>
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
        <p v-if="dash.nextAssembly" style="margin-top: 16px">
          <strong
            >{{ t("nextAssembly") }}: {{ dash.nextAssembly.title }}</strong
          >
          <span class="hint">
            · {{ dash.nextAssembly.condoName }} ·
            {{ isoToBr(dash.nextAssembly.heldOn) }}
          </span>
        </p>
        <p v-else class="hint" style="margin-top: 16px">
          {{ t("emptyAssemblies") }}
          <button
            type="button"
            class="btn link"
            @click="emit('go', 'assemblies')"
          >
            {{ t("tabAssemblies") }}
          </button>
        </p>
      </div>
    </template>
  </div>
  <p v-else class="hint">{{ t("loading") }}</p>
</template>
