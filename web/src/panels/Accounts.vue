<script setup lang="ts">
import { guarded } from "../guard";
import { onMounted, ref, watch } from "vue";
import { api } from "../api";
import Modal from "../components/Modal.vue";
import Picker from "../components/Picker.vue";
import { t } from "../i18n";
import {
  brToIso,
  competenceToIso,
  currentCompetenceBr,
  fail,
  isoToBr,
  money,
  parseMoney,
  todayBr,
} from "../ui";

interface Entry {
  id: string;
  kind: string;
  category: string;
  description: string;
  amountCents: number;
  entryDate: string;
}
interface Report {
  feesReceivedCents: number;
  otherIncomeCents: number;
  incomeCents: number;
  expenses: { category: string; totalCents: number }[];
  expensesCents: number;
  monthBalanceCents: number;
  balanceBeforeCents: number;
  balanceCents: number;
  openFeesCents: number;
}
const props = defineProps<{ condoId: string }>();
const entries = ref<Entry[]>([]);
const report = ref<Report | null>(null);
const month = ref(currentCompetenceBr());
const modal = ref(false);
const form = ref({
  kind: "expense",
  category: "",
  description: "",
  amount: "",
  entryDate: todayBr(),
});

async function load() {
  if (!props.condoId) return;
  try {
    const data = await api<{ entries: Entry[] }>(
      `/api/condos/${props.condoId}/ledger`,
    );
    entries.value = data.entries;
    report.value = await api<Report>(
      `/api/condos/${props.condoId}/report?month=${competenceToIso(month.value)}`,
    );
  } catch (err) {
    fail(err);
  }
}
watch(() => props.condoId, load);
onMounted(load);

async function create() {
  try {
    await api(`/api/condos/${props.condoId}/ledger`, {
      method: "POST",
      body: {
        kind: form.value.kind,
        category: form.value.category,
        description: form.value.description,
        amountCents: parseMoney(form.value.amount),
        entryDate: brToIso(form.value.entryDate),
      },
    });
    modal.value = false;
    form.value = { ...form.value, category: "", description: "", amount: "" };
    await load();
  } catch (err) {
    fail(err);
  }
}
async function remove(entry: Entry) {
  try {
    await api(`/api/ledger/${entry.id}`, { method: "DELETE" });
    await load();
  } catch (err) {
    fail(err);
  }
}
const { busy: createBusy, run: createRun } = guarded(create);
</script>
<template>
  <div>
    <div class="page-head">
      <h1>{{ t("tabAccounts") }}</h1>
      <span class="spacer" />
      <button type="button" class="btn primary" @click="modal = true">
        {{ t("newEntry") }}
      </button>
    </div>
    <div class="toolbar">
      <label style="flex-direction: row; align-items: center; gap: 8px">
        {{ t("reportMonth") }}
        <input v-model="month" style="width: 110px" />
      </label>
      <button type="button" class="btn ghost" @click="load">
        {{ t("showReport") }}
      </button>
    </div>

    <div v-if="report" class="grid-2" style="margin-bottom: 16px">
      <div class="panel panel-pad">
        <h2>{{ t("reportTitle") }}</h2>
        <dl class="kv" style="margin-top: 12px">
          <dt>{{ t("feesReceived") }}</dt>
          <dd>{{ money(report.feesReceivedCents) }}</dd>
          <dt>{{ t("otherIncome") }}</dt>
          <dd>{{ money(report.otherIncomeCents) }}</dd>
          <dt>{{ t("totalIncome") }}</dt>
          <dd>{{ money(report.incomeCents) }}</dd>
          <dt>{{ t("totalExpenses") }}</dt>
          <dd>{{ money(report.expensesCents) }}</dd>
          <dt>{{ t("monthBalance") }}</dt>
          <dd>{{ money(report.monthBalanceCents) }}</dd>
          <dt>{{ t("balanceBefore") }}</dt>
          <dd>{{ money(report.balanceBeforeCents) }}</dd>
          <dt>{{ t("balanceNow") }}</dt>
          <dd>{{ money(report.balanceCents) }}</dd>
          <dt>{{ t("summaryOpen") }}</dt>
          <dd>{{ money(report.openFeesCents) }}</dd>
        </dl>
      </div>
      <div class="panel panel-pad">
        <h2>{{ t("expensesByCategory") }}</h2>
        <dl v-if="report.expenses.length" class="kv" style="margin-top: 12px">
          <template v-for="expense in report.expenses" :key="expense.category">
            <dt>{{ expense.category || "—" }}</dt>
            <dd>{{ money(expense.totalCents) }}</dd>
          </template>
        </dl>
        <p v-else class="hint" style="margin-top: 12px">
          {{ t("emptyLedger") }}
        </p>
      </div>
    </div>

    <div v-if="entries.length === 0" class="panel empty">
      {{ t("emptyLedger") }}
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
          <tr v-for="entry in entries" :key="entry.id">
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
                class="btn link danger"
                @click="remove(entry)"
              >
                {{ t("delete") }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <Modal v-if="modal" :title="t('newEntry')" @close="modal = false">
      <form class="form" @submit.prevent="createRun">
        <div class="form-row">
          <label>
            {{ t("entryKind") }}
            <Picker
              v-model="form.kind"
              :label="t('entryKind')"
              :options="[
                { value: 'expense', label: t('expense') },
                { value: 'income', label: t('income') },
              ]"
            />
          </label>
          <label>{{ t("category") }}<input v-model="form.category" /></label>
        </div>
        <label
          >{{ t("description") }}<input v-model="form.description" required
        /></label>
        <div class="form-row">
          <label
            >{{ t("amount")
            }}<input v-model="form.amount" inputmode="decimal" required
          /></label>
          <label
            >{{ t("entryDate") }}<input v-model="form.entryDate" required
          /></label>
        </div>
        <div class="form-actions">
          <button type="button" class="btn ghost" @click="modal = false">
            {{ t("cancel") }}
          </button>
          <button type="submit" class="btn primary" :disabled="createBusy">
            {{ t("save") }}
          </button>
        </div>
      </form>
    </Modal>
  </div>
</template>
