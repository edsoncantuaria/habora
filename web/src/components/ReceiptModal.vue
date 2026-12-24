<script setup lang="ts">
import { onMounted, ref } from "vue";
import { api } from "../api";
import { t } from "../i18n";
import { competenceToBr, fail, isoToBr, money } from "../ui";
import { methodLabel } from "../lib/labels";
import Modal from "./Modal.vue";

interface Receipt {
  amountCents: number;
  method: string;
  paidAt: string;
  condoName: string;
  condoDocument: string;
  unitLabel: string;
  block: string;
  competence: string;
  payerName: string;
  feeRemainingCents: number;
}
const props = defineProps<{ paymentId: string }>();
const emit = defineEmits<{ close: [] }>();
const receipt = ref<Receipt | null>(null);
const printReceipt = () => window.print();
onMounted(async () => {
  try {
    const data = await api<{ receipt: Receipt }>(
      `/api/payments/${props.paymentId}/receipt`,
    );
    receipt.value = data.receipt;
  } catch (err) {
    fail(err);
    emit("close");
  }
});
</script>
<template>
  <Modal :title="t('receiptTitle')" @close="emit('close')">
    <p v-if="!receipt" class="hint">{{ t("loading") }}</p>
    <div v-if="receipt" class="receipt printable">
      <p class="receipt-value">{{ money(receipt.amountCents) }}</p>
      <dl class="kv">
        <dt>{{ t("tabCondos") }}</dt>
        <dd>
          {{ receipt.condoName
          }}<span v-if="receipt.condoDocument" class="hint">
            · {{ receipt.condoDocument }}</span
          >
        </dd>
        <dt>{{ t("receiptUnit") }}</dt>
        <dd>
          {{ receipt.block ? receipt.block + " · " : ""
          }}{{ receipt.unitLabel }}
        </dd>
        <dt>{{ t("receiptPayer") }}</dt>
        <dd>{{ receipt.payerName || "—" }}</dd>
        <dt>{{ t("receiptCompetence") }}</dt>
        <dd>{{ competenceToBr(receipt.competence) }}</dd>
        <dt>{{ t("receiptMethod") }}</dt>
        <dd>{{ methodLabel(receipt.method) }}</dd>
        <dt>{{ t("receiptDate") }}</dt>
        <dd>{{ isoToBr(receipt.paidAt) }}</dd>
        <dt>{{ t("receiptBalance") }}</dt>
        <dd>{{ money(receipt.feeRemainingCents) }}</dd>
      </dl>
      <div class="form-actions receipt-actions">
        <button type="button" class="btn ghost" @click="emit('close')">
          {{ t("close") }}
        </button>
        <button type="button" class="btn primary" @click="printReceipt">
          {{ t("print") }}
        </button>
      </div>
    </div>
  </Modal>
</template>
