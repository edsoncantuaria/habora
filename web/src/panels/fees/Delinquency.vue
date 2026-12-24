<script setup lang="ts">
import { Download } from "lucide-vue-next";
import { t } from "../../i18n";
import { downloadCsv } from "../../lib/csv";
import { maskPhone, telHref } from "../../lib/masks";
import { unitName } from "../../lib/units";
import { isoToBr, money, moneyInput } from "../../ui";

export interface Debtor {
  unitId: string;
  unitLabel: string;
  block: string;
  contactName: string;
  contactPhone: string;
  fees: number;
  totalCents: number;
  oldestDue: string;
}
const props = defineProps<{ rows: Debtor[] }>();
const emit = defineEmits<{ open: [Debtor] }>();

function exportCsv() {
  downloadCsv(t("delinquency"), [
    [
      t("unit"),
      t("residentName"),
      t("phone"),
      t("feesCount"),
      t("oldestDue"),
      t("amount"),
    ],
    ...props.rows.map((row) => [
      unitName({ block: row.block, label: row.unitLabel }),
      row.contactName,
      maskPhone(row.contactPhone),
      row.fees,
      isoToBr(row.oldestDue),
      moneyInput(row.totalCents),
    ]),
  ]);
}
</script>
<template>
  <div class="panel">
    <div class="panel-pad panel-head">
      <div class="section-title">
        <h2>{{ t("delinquency") }}</h2>
        <span class="hint">{{ t("allMonths") }}</span>
        <span class="spacer" />
        <button
          v-if="rows.length"
          type="button"
          class="btn ghost small"
          @click="exportCsv"
        >
          <Download :size="13" aria-hidden="true" />CSV
        </button>
      </div>
    </div>
    <div v-if="rows.length === 0" class="empty">
      {{ t("delinquencyEmpty") }}
    </div>
    <div v-else class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{{ t("unit") }}</th>
            <th>{{ t("residentName") }}</th>
            <th class="num">{{ t("feesCount") }}</th>
            <th>{{ t("oldestDue") }}</th>
            <th class="num">{{ t("total") }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.unitId">
            <td class="cell-main">
              {{ unitName({ block: row.block, label: row.unitLabel }) }}
            </td>
            <td>
              {{ row.contactName || "—" }}
              <a
                v-if="row.contactPhone"
                class="cell-sub nowrap"
                :href="telHref(row.contactPhone)"
                >· {{ maskPhone(row.contactPhone) }}</a
              >
            </td>
            <td class="num">{{ row.fees }}</td>
            <td>{{ isoToBr(row.oldestDue) }}</td>
            <td class="num">{{ money(row.totalCents) }}</td>
            <td class="num">
              <button type="button" class="btn link" @click="emit('open', row)">
                {{ t("seeUnitFees") }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
