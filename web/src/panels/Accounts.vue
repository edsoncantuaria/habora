<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Download, Printer } from "lucide-vue-next";
import { api } from "../api";
import ConfirmModal from "../components/ConfirmModal.vue";
import LoadState from "../components/LoadState.vue";
import Modal from "../components/Modal.vue";
import MonthStepper from "../components/MonthStepper.vue";
import Tabs from "../components/Tabs.vue";
import { t } from "../i18n";
import { downloadCsv } from "../lib/csv";
import { useResource } from "../lib/resource";
import {
  competenceToIso,
  currentCompetenceBr,
  fail,
  isoToBr,
  money,
  moneyInput,
  toast,
  todayBr,
} from "../ui";
import EntryModal from "./accounts/EntryModal.vue";
import ReportSummary from "./accounts/ReportSummary.vue";
import type { Entry, Report } from "./accounts/types";

const props = defineProps<{ condoId: string }>();
const entries = ref<Entry[]>([]);
const report = ref<Report | null>(null);
const month = ref(currentCompetenceBr());
const view = ref("report");
const editing = ref<{ entry: Entry | null } | null>(null);
const removing = ref<Entry | null>(null);
const printing = ref(false);
const printNow = () => window.print();

const { loading, ready, error, reload } = useResource(
  () =>
    Promise.all([
      api<{ entries: Entry[] }>(`/api/condos/${props.condoId}/ledger`),
      api<Report>(
        `/api/condos/${props.condoId}/report?month=${competenceToIso(month.value)}`,
      ),
    ]),
  ([ledger, data]) => {
    entries.value = ledger.entries;
    report.value = data;
  },
);
// Um só mês vale para o resumo, os lançamentos, o CSV e a impressão.
watch(month, () => {
  ready.value = false;
  void reload();
});
const monthEntries = computed(() =>
  entries.value.filter((e) =>
    e.entryDate.startsWith(competenceToIso(month.value)),
  ),
);
const categories = computed(() => [
  ...new Set(entries.value.map((e) => e.category).filter(Boolean)),
]);
const defaultDate = computed(() =>
  month.value === currentCompetenceBr() ? todayBr() : `01/${month.value}`,
);

function onSaved(savedMonth: string) {
  view.value = "entries";
  if (savedMonth === month.value) void reload();
  else month.value = savedMonth;
}
async function remove() {
  try {
    await api(`/api/ledger/${removing.value?.id}`, { method: "DELETE" });
    toast(t("entryRemoved"));
    await reload();
  } catch (err) {
    fail(err);
  }
}
function exportCsv() {
  downloadCsv(`${t("entries")}-${competenceToIso(month.value)}`, [
    [
      t("entryDate"),
      t("description"),
      t("category"),
      t("entryKind"),
      t("amount"),
    ],
    ...monthEntries.value.map((e) => [
      isoToBr(e.entryDate),
      e.description,
      e.category,
      t(e.kind),
      moneyInput(e.amountCents),
    ]),
  ]);
}
</script>
<template>
  <div>
    <div class="page-head">
      <h1>{{ t("tabAccounts") }}</h1>
      <span class="spacer" />
      <button
        type="button"
        class="btn primary"
        @click="editing = { entry: null }"
      >
        {{ t("newEntry") }}
      </button>
    </div>
    <Tabs
      v-model="view"
      :label="t('tabAccounts')"
      :items="[
        { value: 'report', label: t('reportTitle') },
        { value: 'entries', label: t('entries') },
      ]"
    />
    <div class="toolbar">
      <MonthStepper v-model="month" :label="t('reportMonth')" />
      <span class="spacer" />
      <button
        v-if="view === 'report' && ready"
        type="button"
        class="btn ghost small"
        @click="printing = true"
      >
        <Printer :size="13" aria-hidden="true" />{{ t("print") }}
      </button>
      <button
        v-if="view === 'entries' && monthEntries.length"
        type="button"
        class="btn ghost small"
        @click="exportCsv"
      >
        <Download :size="13" aria-hidden="true" />CSV
      </button>
    </div>

    <LoadState :ready="ready" :loading="loading" :error="error" @retry="reload">
      <ReportSummary v-if="view === 'report' && report" :report="report" />
      <template v-else>
        <div v-if="monthEntries.length === 0" class="panel empty">
          <p>{{ t("emptyLedger") }}</p>
          <p class="empty-cta">
            <button
              type="button"
              class="btn primary"
              @click="editing = { entry: null }"
            >
              {{ t("newEntry") }}
            </button>
          </p>
        </div>
        <div v-else class="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>{{ t("entryDate") }}</th>
                <th>{{ t("description") }}</th>
                <th>{{ t("category") }}</th>
                <th>{{ t("entryKind") }}</th>
                <th class="num">{{ t("amount") }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="entry in monthEntries" :key="entry.id">
                <td>{{ isoToBr(entry.entryDate) }}</td>
                <td class="cell-main">{{ entry.description }}</td>
                <td>{{ entry.category || "—" }}</td>
                <td>
                  <span
                    class="chip"
                    :class="entry.kind === 'income' ? 'ok' : 'error'"
                  >
                    <span class="dot" />{{ t(entry.kind) }}
                  </span>
                </td>
                <td class="num">{{ money(entry.amountCents) }}</td>
                <td class="num">
                  <button
                    type="button"
                    class="btn link"
                    @click="editing = { entry }"
                  >
                    {{ t("edit") }}
                  </button>
                  <button
                    type="button"
                    class="btn link danger"
                    @click="removing = entry"
                  >
                    {{ t("delete") }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </LoadState>

    <EntryModal
      v-if="editing"
      :condo-id="condoId"
      :entry="editing.entry"
      :default-date="defaultDate"
      :categories="categories"
      @close="editing = null"
      @saved="onSaved"
    />
    <ConfirmModal
      v-if="removing"
      :title="t('delete')"
      :message="`${t('confirmDeleteEntry')} ${removing.description} · ${money(removing.amountCents)}`"
      :confirm-label="t('delete')"
      :run="remove"
      danger
      @close="removing = null"
    />
    <Modal
      v-if="printing && report"
      :title="`${t('reportTitle')} ${month}`"
      @close="printing = false"
    >
      <div class="printable stack">
        <h2>{{ t("reportTitle") }} · {{ month }}</h2>
        <ReportSummary :report="report" />
        <p v-for="entry in monthEntries" :key="entry.id">
          {{ isoToBr(entry.entryDate) }} · {{ t(entry.kind) }} ·
          {{ entry.description }} · {{ money(entry.amountCents) }}
        </p>
      </div>
      <div class="form-actions no-print">
        <button type="button" class="btn ghost" @click="printing = false">
          {{ t("close") }}
        </button>
        <button type="button" class="btn primary" @click="printNow">
          {{ t("print") }}
        </button>
      </div>
    </Modal>
  </div>
</template>
