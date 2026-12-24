<script setup lang="ts">
import { computed, ref } from "vue";
import { api } from "../api";
import { t } from "../i18n";
import LoadState from "../components/LoadState.vue";
import { notices, type NoticeCounts, type NoticeKind } from "../lib/notices";
import { useResource } from "../lib/resource";
import { isoToBr, money } from "../ui";

interface Dash extends NoticeCounts {
  condos: number;
  units: number;
  residents: number;
  openFeesCents: number;
  openFeesCount: number;
  monthReceivedCents: number;
  monthExpensesCents: number;
  nextAssembly: {
    title: string;
    heldOn: string;
    condoId: string;
    condoName: string;
  } | null;
}
const emit = defineEmits<{
  go: [string];
  notice: [NoticeKind, string];
  newCondo: [];
  assembly: [string];
}>();
const dash = ref<Dash | null>(null);
const { loading, ready, error, reload } = useResource(
  () => api<Dash>("/api/dashboard"),
  (data) => (dash.value = data),
);
const exceptions = computed(() =>
  dash.value
    ? notices(dash.value, ["overdue", "tickets", "packages", "visitors"])
    : [],
);
</script>
<template>
  <LoadState :ready="ready" :loading="loading" :error="error" @retry="reload">
    <div v-if="dash" class="stack">
      <div v-if="dash.condos === 0" class="panel empty">
        <p>{{ t("noCondoYet") }}</p>
        <p style="margin-top: 12px">
          <button type="button" class="btn primary" @click="emit('newCondo')">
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
        <div v-if="exceptions.length" class="exception-row">
          <button
            v-for="row in exceptions"
            :key="`${row.kind}-${row.condoId}`"
            type="button"
            class="exception-chip"
            @click="emit('notice', row.kind, row.condoId)"
          >
            <span class="dot" :class="row.dot" />{{ t(row.label) }}
            <template v-if="dash.condos > 1"> · {{ row.condoName }}</template>
            · {{ row.count }}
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
            <button
              type="button"
              class="btn link next-assembly"
              @click="emit('assembly', dash.nextAssembly.condoId)"
            >
              <strong
                >{{ t("nextAssembly") }}: {{ dash.nextAssembly.title }}</strong
              >
              <span class="hint">
                · {{ dash.nextAssembly.condoName }} ·
                {{ isoToBr(dash.nextAssembly.heldOn) }}
              </span>
            </button>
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
  </LoadState>
</template>
