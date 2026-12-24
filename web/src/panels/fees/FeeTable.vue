<script setup lang="ts">
import RowMenu from "../../components/RowMenu.vue";
import { t } from "../../i18n";
import { unitName } from "../../lib/units";
import type { Fee } from "../../types";
import { competenceToBr, isoToBr, money } from "../../ui";

defineProps<{ fees: Fee[] }>();
const emit = defineEmits<{
  charge: [Fee];
  pay: [Fee];
  history: [Fee];
  cancel: [Fee];
}>();

function status(fee: Fee): { label: string; cls: string } {
  if (fee.status === "paid") return { label: t("paid"), cls: "ok" };
  if (fee.status === "cancelled")
    return { label: t("cancelled"), cls: "muted" };
  if (fee.overdue) return { label: t("overdue"), cls: "error" };
  return { label: t("open"), cls: "warn" };
}
</script>
<template>
  <div class="panel table-wrap">
    <table>
      <thead>
        <tr>
          <th>{{ t("unit") }}</th>
          <th>{{ t("dueDate") }}</th>
          <th class="num">{{ t("fee") }}</th>
          <th class="num">{{ t("total") }}</th>
          <th class="num">{{ t("remaining") }}</th>
          <th>{{ t("status") }}</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="fee in fees" :key="fee.id">
          <td class="cell-main">
            {{ unitName({ block: fee.block, label: fee.unitLabel }) }}
            <span class="cell-sub">{{ competenceToBr(fee.competence) }}</span>
          </td>
          <td>
            {{ isoToBr(fee.dueDate) }}
            <span
              v-if="fee.daysLate > 0 && fee.status === 'open'"
              class="cell-sub"
            >
              · {{ fee.daysLate }} {{ t("daysLate").toLowerCase() }}
            </span>
          </td>
          <td class="num">{{ money(fee.amountCents) }}</td>
          <td class="num">{{ money(fee.totalCents) }}</td>
          <td class="num">{{ money(fee.remainingCents) }}</td>
          <td>
            <span class="chip" :class="status(fee).cls">
              <span class="dot" />{{ status(fee).label }}
            </span>
          </td>
          <td class="num nowrap">
            <template v-if="fee.status === 'open'">
              <button
                type="button"
                class="btn link"
                @click="emit('charge', fee)"
              >
                {{ t("charge") }}
              </button>
              <RowMenu
                :items="[
                  { label: t('registerPayment'), run: () => emit('pay', fee) },
                  {
                    label: t('chargesHistory'),
                    run: () => emit('history', fee),
                  },
                  {
                    label: t('cancelFee'),
                    danger: true,
                    run: () => emit('cancel', fee),
                  },
                ]"
              />
            </template>
            <button
              v-else
              type="button"
              class="btn link"
              @click="emit('history', fee)"
            >
              {{ t("chargesHistory") }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
