<script setup lang="ts">
import { ref } from "vue";
import { api } from "../../api";
import LoadState from "../../components/LoadState.vue";
import Modal from "../../components/Modal.vue";
import ReceiptModal from "../../components/ReceiptModal.vue";
import { t } from "../../i18n";
import { chargeStatusLabel, methodLabel } from "../../lib/labels";
import { useResource } from "../../lib/resource";
import type { Charge, Fee } from "../../types";
import { isoToBr, money } from "../../ui";

interface Payment {
  id: string;
  amountCents: number;
  method: string;
  paidAt: string;
}
const props = defineProps<{ fee: Fee }>();
const emit = defineEmits<{ close: [] }>();
const charges = ref<Charge[]>([]);
const payments = ref<Payment[]>([]);
const receiptId = ref("");
const { loading, ready, error, reload } = useResource(
  () =>
    api<{ charges: Charge[]; payments: Payment[] }>(
      `/api/fees/${props.fee.id}/charges`,
    ),
  (data) => {
    charges.value = data.charges;
    payments.value = data.payments;
  },
);
</script>
<template>
  <Modal :title="t('chargesHistory')" @close="emit('close')">
    <LoadState :ready="ready" :loading="loading" :error="error" @retry="reload">
      <div class="stack history">
        <p v-for="charge in charges" :key="charge.id">
          <strong>{{ money(charge.amountCents) }}</strong>
          <span class="hint">
            · {{ methodLabel(charge.provider) }} · {{ charge.installments }}x ·
            {{ chargeStatusLabel(charge.status) }}
          </span>
        </p>
        <p v-for="payment in payments" :key="payment.id" class="row">
          <strong>{{ money(payment.amountCents) }}</strong>
          <span class="hint"
            >· {{ methodLabel(payment.method) }} ·
            {{ isoToBr(payment.paidAt) }}</span
          >
          <button
            type="button"
            class="btn link"
            @click="receiptId = payment.id"
          >
            {{ t("receipt") }}
          </button>
        </p>
        <p v-if="!charges.length && !payments.length" class="hint">
          {{ t("noRecords") }}
        </p>
      </div>
    </LoadState>
  </Modal>
  <ReceiptModal
    v-if="receiptId"
    :payment-id="receiptId"
    @close="receiptId = ''"
  />
</template>
