<script setup lang="ts">
import { t } from "../../i18n";
import { money } from "../../ui";
import type { Report } from "./types";

defineProps<{ report: Report }>();
const LINES: [string, keyof Omit<Report, "expenses">][] = [
  ["feesReceived", "feesReceivedCents"],
  ["otherIncome", "otherIncomeCents"],
  ["totalIncome", "incomeCents"],
  ["totalExpenses", "expensesCents"],
  ["monthBalance", "monthBalanceCents"],
  ["balanceBefore", "balanceBeforeCents"],
  ["balanceNow", "balanceCents"],
  ["summaryOpen", "openFeesCents"],
];
</script>
<template>
  <div class="grid-2">
    <div class="panel panel-pad">
      <h2>{{ t("monthSummary") }}</h2>
      <dl class="kv report-kv">
        <template v-for="[label, field] in LINES" :key="field">
          <dt>{{ t(label) }}</dt>
          <dd>{{ money(report[field]) }}</dd>
        </template>
      </dl>
    </div>
    <div class="panel panel-pad">
      <h2>{{ t("expensesByCategory") }}</h2>
      <dl v-if="report.expenses.length" class="kv report-kv">
        <template v-for="expense in report.expenses" :key="expense.category">
          <dt>{{ expense.category || "—" }}</dt>
          <dd>{{ money(expense.totalCents) }}</dd>
        </template>
      </dl>
      <p v-else class="hint report-kv">{{ t("noExpenses") }}</p>
    </div>
  </div>
</template>
