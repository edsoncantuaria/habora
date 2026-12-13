<script setup lang="ts">
import { ref } from "vue";
import { t } from "../i18n";
import type { Charge } from "../types";
import { fail, money, moneyInput, parseMoney, toast } from "../ui";
import Modal from "./Modal.vue";
import Picker from "./Picker.vue";

const props = defineProps<{
  title: string;
  maxCents: number;
  create: (input: {
    provider: string;
    amountCents: number;
    installments: number;
  }) => Promise<Charge>;
}>();
const emit = defineEmits<{ close: []; done: [] }>();
const provider = ref("pix");
const amount = ref(moneyInput(props.maxCents));
const installments = ref("1");
const charge = ref<Charge | null>(null);
const busy = ref(false);

async function submit() {
  busy.value = true;
  try {
    charge.value = await props.create({
      provider: provider.value,
      amountCents: parseMoney(amount.value),
      installments: Number(installments.value),
    });
    emit("done");
  } catch (err) {
    fail(err);
  } finally {
    busy.value = false;
  }
}
async function copyCode() {
  if (!charge.value) return;
  await navigator.clipboard.writeText(charge.value.pixCode);
  toast(t("copied"));
}
</script>
<template>
  <Modal :title="title" @close="emit('close')">
    <form v-if="!charge" class="form" @submit.prevent="submit">
      <label>
        {{ t("provider") }}
        <Picker
          v-model="provider"
          :label="t('provider')"
          :options="[
            { value: 'pix', label: 'Pix' },
            { value: 'stripe', label: 'Stripe' },
            { value: 'mercadopago', label: 'Mercado Pago' },
          ]"
        />
      </label>
      <div class="form-row">
        <label>
          {{ t("amountNow") }}
          <input v-model="amount" inputmode="decimal" required />
        </label>
        <label>
          {{ t("installments") }}
          <Picker
            v-model="installments"
            :label="t('installments')"
            :options="
              Array.from({ length: 12 }, (_, i) => ({
                value: String(i + 1),
                label: `${i + 1}x`,
              }))
            "
          />
        </label>
      </div>
      <p class="hint">{{ t("total") }}: {{ money(maxCents) }}</p>
      <div class="form-actions">
        <button type="button" class="btn ghost" @click="emit('close')">
          {{ t("cancel") }}
        </button>
        <button type="submit" class="btn primary" :disabled="busy">
          {{ t("createCharge") }}
        </button>
      </div>
    </form>
    <div v-else class="form">
      <p class="charge-value">
        {{ money(charge.amountCents) }} · {{ charge.installments }}x ·
        {{ charge.provider }}
      </p>
      <template v-if="charge.pixCode">
        <label>
          {{ t("pixCode") }}
          <textarea readonly rows="4" :value="charge.pixCode" />
        </label>
        <button type="button" class="btn primary" @click="copyCode">
          {{ t("copy") }}
        </button>
      </template>
      <a
        v-if="charge.checkoutUrl"
        class="btn primary"
        :href="charge.checkoutUrl"
        target="_blank"
        rel="noreferrer"
      >
        {{ t("openCheckout") }}
      </a>
      <div class="form-actions">
        <button type="button" class="btn ghost" @click="emit('close')">
          {{ t("close") }}
        </button>
      </div>
    </div>
  </Modal>
</template>
