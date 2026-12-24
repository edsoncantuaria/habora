<script setup lang="ts">
import { computed, ref } from "vue";
import { api } from "../../api";
import MaskInput from "../../components/MaskInput.vue";
import Modal from "../../components/Modal.vue";
import Picker from "../../components/Picker.vue";
import { guarded } from "../../guard";
import { t } from "../../i18n";
import { methodLabel } from "../../lib/labels";
import { maskMoney } from "../../lib/masks";
import { unitName } from "../../lib/units";
import type { Fee } from "../../types";
import { fail, money, moneyInput, parseMoney, toast } from "../../ui";

const props = defineProps<{ fee: Fee }>();
const emit = defineEmits<{ close: []; done: [] }>();
const amount = ref(maskMoney(moneyInput(props.fee.remainingCents)));
const method = ref("pix-manual");
const cents = computed(() => parseMoney(amount.value));
const invalid = computed(
  () => cents.value < 1 || cents.value > props.fee.remainingCents,
);

async function register() {
  if (invalid.value) return;
  try {
    await api(`/api/fees/${props.fee.id}/payments`, {
      method: "POST",
      body: { amountCents: cents.value, method: method.value },
    });
    toast(t("paymentSaved"));
    emit("done");
    emit("close");
  } catch (err) {
    fail(err);
  }
}
const { busy, run } = guarded(register);
</script>
<template>
  <Modal :title="t('registerPayment')" @close="emit('close')">
    <form class="form" @submit.prevent="run">
      <p class="hint">
        {{ t("unit") }}
        {{ unitName({ block: fee.block, label: fee.unitLabel }) }} ·
        {{ t("remaining") }} {{ money(fee.remainingCents) }}
      </p>
      <label>
        {{ t("amountNow") }}
        <MaskInput
          v-model="amount"
          :mask="maskMoney"
          inputmode="decimal"
          required
          :aria-invalid="invalid ? 'true' : undefined"
        />
      </label>
      <p v-if="invalid" class="field-error" role="alert">
        {{ t("amountRange") }} {{ money(fee.remainingCents) }}
      </p>
      <div class="field">
        <span>{{ t("paymentMethod") }}</span>
        <Picker
          v-model="method"
          :label="t('paymentMethod')"
          :options="
            ['pix-manual', 'transfer', 'cash', 'card'].map((value) => ({
              value,
              label: methodLabel(value),
            }))
          "
        />
      </div>
      <div class="form-actions">
        <button type="button" class="btn ghost" @click="emit('close')">
          {{ t("cancel") }}
        </button>
        <button type="submit" class="btn primary" :disabled="busy || invalid">
          {{ t("confirmPayment") }}
        </button>
      </div>
    </form>
  </Modal>
</template>
