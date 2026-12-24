<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Download } from "lucide-vue-next";
import { api } from "../api";
import ChargeModal from "../components/ChargeModal.vue";
import ConfirmModal from "../components/ConfirmModal.vue";
import LoadState from "../components/LoadState.vue";
import MonthStepper from "../components/MonthStepper.vue";
import Picker from "../components/Picker.vue";
import Tabs from "../components/Tabs.vue";
import { t } from "../i18n";
import { downloadCsv } from "../lib/csv";
import { useResource } from "../lib/resource";
import { unitName } from "../lib/units";
import type { Charge, Fee } from "../types";
import {
  competenceToBr,
  competenceToIso,
  currentCompetenceBr,
  fail,
  isoToBr,
  money,
  moneyInput,
  toast,
} from "../ui";
import Delinquency, { type Debtor } from "./fees/Delinquency.vue";
import FeeTable from "./fees/FeeTable.vue";
import GenerateModal from "./fees/GenerateModal.vue";
import HistoryModal from "./fees/HistoryModal.vue";
import PayModal from "./fees/PayModal.vue";

const props = defineProps<{ condoId: string; startView?: string }>();
const emit = defineEmits<{ condos: [] }>();
const fees = ref<Fee[]>([]);
const debtors = ref<Debtor[]>([]);
const summary = ref({
  openCents: 0,
  overdueCents: 0,
  overdueCount: 0,
  paidCents: 0,
});
const view = ref(props.startView ?? "month");
const competence = ref(currentCompetenceBr());
const statusFilter = ref("all");
const search = ref("");
const action = ref<{ kind: string; fee: Fee | null } | null>(null);

const { loading, ready, error, reload } = useResource(
  () =>
    Promise.all([
      api<{ fees: Fee[]; summary: typeof summary.value }>(
        `/api/condos/${props.condoId}/fees?competence=${competenceToIso(competence.value)}`,
      ),
      api<{ units: Debtor[] }>(`/api/condos/${props.condoId}/delinquency`),
    ]),
  ([month, late]) => {
    fees.value = month.fees;
    summary.value = month.summary;
    debtors.value = late.units;
  },
);
// Mês novo: as linhas do anterior não podem ficar na tela com outro período.
watch(competence, () => {
  ready.value = false;
  void reload();
});

const filtered = computed(() =>
  fees.value.filter((fee) => {
    const name = `${fee.block} ${fee.unitLabel} ${unitName({ block: fee.block, label: fee.unitLabel })}`;
    if (!name.toLowerCase().includes(search.value.trim().toLowerCase()))
      return false;
    if (statusFilter.value === "all") return true;
    if (statusFilter.value === "overdue") return fee.overdue;
    return fee.status === statusFilter.value;
  }),
);

function open(kind: string, fee: Fee | null = null) {
  action.value = { kind, fee };
}
async function createFeeCharge(input: {
  provider: string;
  amountCents: number;
  installments: number;
}): Promise<Charge> {
  const data = await api<{ charge: Charge }>(
    `/api/fees/${action.value?.fee?.id}/charge`,
    { method: "POST", body: input },
  );
  return data.charge;
}
async function cancelFee() {
  try {
    await api(`/api/fees/${action.value?.fee?.id}/cancel`, { method: "POST" });
    toast(t("feeCancelled"));
    await reload();
  } catch (err) {
    fail(err);
  }
}
function onGenerated(data: {
  month: string;
  created: number;
  skipped: number;
}) {
  toast(
    `${t("feesGenerated")}: ${data.created} · ${t("feesSkipped")}: ${data.skipped}`,
    data.created ? "ok" : "warn",
    {
      label: t("seeOpenFees"),
      run: () => (statusFilter.value = "open"),
    },
  );
  search.value = "";
  if (data.month === competence.value) void reload();
  else competence.value = data.month;
}
function openDebtor(row: Debtor) {
  competence.value = competenceToBr(row.oldestDue.slice(0, 7));
  search.value = unitName({ block: row.block, label: row.unitLabel });
  statusFilter.value = "overdue";
  view.value = "month";
}
function exportCsv() {
  downloadCsv(`${t("tabFees")}-${competenceToIso(competence.value)}`, [
    [
      t("unit"),
      t("dueDate"),
      t("fee"),
      t("total"),
      t("receivedLabelShort"),
      t("remaining"),
      t("status"),
    ],
    ...filtered.value.map((f) => [
      unitName({ block: f.block, label: f.unitLabel }),
      isoToBr(f.dueDate),
      moneyInput(f.amountCents),
      moneyInput(f.totalCents),
      moneyInput(f.paidCents),
      moneyInput(f.remainingCents),
      f.overdue ? t("overdue") : t(f.status === "open" ? "open" : f.status),
    ]),
  ]);
}
</script>
<template>
  <div>
    <div class="page-head">
      <h1>{{ t("tabFees") }}</h1>
      <span class="spacer" />
      <button type="button" class="btn primary" @click="open('generate')">
        {{ t("generateFees") }}
      </button>
    </div>
    <Tabs
      v-model="view"
      :label="t('tabFees')"
      :items="[
        { value: 'month', label: t('monthFees') },
        { value: 'late', label: t('delinquency') },
      ]"
    />
    <div v-if="view === 'month'" class="toolbar">
      <MonthStepper v-model="competence" :label="t('competence')" />
      <div class="filter-picker">
        <Picker
          v-model="statusFilter"
          :label="t('status')"
          :options="[
            { value: 'all', label: t('allStatuses') },
            { value: 'open', label: t('open') },
            { value: 'overdue', label: t('overdue') },
            { value: 'paid', label: t('paid') },
            { value: 'cancelled', label: t('cancelled') },
          ]"
        />
      </div>
      <input
        v-model="search"
        class="search-input"
        :placeholder="t('searchUnit')"
        :aria-label="t('search')"
      />
      <span class="spacer" />
      <button
        v-if="filtered.length"
        type="button"
        class="btn ghost small"
        @click="exportCsv"
      >
        <Download :size="13" aria-hidden="true" />CSV
      </button>
    </div>

    <LoadState :ready="ready" :loading="loading" :error="error" @retry="reload">
      <template v-if="view === 'month'">
        <div class="panel summary-panel">
          <div class="summary-strip">
            <button
              v-if="summary.overdueCount > 0"
              type="button"
              class="exception-chip"
              @click="statusFilter = 'overdue'"
            >
              <span class="dot error" />{{ t("summaryOverdue") }} ·
              {{ summary.overdueCount }} · {{ money(summary.overdueCents) }}
            </button>
            <p v-else class="hint">
              {{ t("summaryOverdue") }}: {{ money(summary.overdueCents) }}
            </p>
            <p class="hint summary-line">
              {{ t("summaryOpen") }} {{ money(summary.openCents) }} ·
              {{ t("summaryPaid") }} {{ money(summary.paidCents) }}
            </p>
          </div>
        </div>
        <div v-if="fees.length === 0" class="panel empty">
          <p>{{ t("emptyFees") }}</p>
          <p class="empty-cta">
            <button type="button" class="btn primary" @click="open('generate')">
              {{ t("generateFees") }}
            </button>
          </p>
        </div>
        <div v-else-if="filtered.length === 0" class="panel empty">
          {{ t("noResults") }}
        </div>
        <FeeTable
          v-else
          :fees="filtered"
          @charge="(f) => open('charge', f)"
          @pay="(f) => open('pay', f)"
          @history="(f) => open('history', f)"
          @cancel="(f) => open('cancel', f)"
        />
      </template>
      <Delinquency v-else :rows="debtors" @open="openDebtor" />
    </LoadState>

    <GenerateModal
      v-if="action?.kind === 'generate'"
      :condo-id="condoId"
      :month="competence"
      @close="action = null"
      @done="onGenerated"
      @condos="emit('condos')"
    />
    <template v-if="action?.fee">
      <ChargeModal
        v-if="action.kind === 'charge'"
        :title="t('chargeTitle')"
        :max-cents="action.fee.remainingCents"
        :create="createFeeCharge"
        @close="action = null"
        @done="reload"
      />
      <PayModal
        v-else-if="action.kind === 'pay'"
        :fee="action.fee"
        @close="action = null"
        @done="reload"
      />
      <HistoryModal
        v-else-if="action.kind === 'history'"
        :fee="action.fee"
        @close="action = null"
      />
      <ConfirmModal
        v-else-if="action.kind === 'cancel'"
        :title="t('cancelFee')"
        :message="t('confirmCancelFee')"
        :confirm-label="t('cancelFee')"
        :run="cancelFee"
        danger
        @close="action = null"
      />
    </template>
  </div>
</template>
