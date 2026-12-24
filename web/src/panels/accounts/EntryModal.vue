<script setup lang="ts">
import { computed, ref } from "vue";
import { api } from "../../api";
import MaskInput from "../../components/MaskInput.vue";
import Modal from "../../components/Modal.vue";
import Picker from "../../components/Picker.vue";
import { guarded } from "../../guard";
import { t } from "../../i18n";
import { isBrDate, maskDate, maskMoney } from "../../lib/masks";
import {
  brToIso,
  fail,
  isoToBr,
  moneyInput,
  parseMoney,
  toast,
} from "../../ui";
import type { Entry } from "./types";

const props = defineProps<{
  condoId: string;
  entry?: Entry | null;
  defaultDate: string;
  categories: string[];
}>();
const emit = defineEmits<{ close: []; saved: [string] }>();
const current = props.entry;
const form = ref({
  kind: current?.kind ?? "expense",
  category: current?.category ?? "",
  description: current?.description ?? "",
  amount: current ? maskMoney(moneyInput(current.amountCents)) : "",
  entryDate: current ? isoToBr(current.entryDate) : props.defaultDate,
});
const badDate = computed(() => !isBrDate(form.value.entryDate));
const badAmount = ref(false);

async function save() {
  const amountCents = parseMoney(form.value.amount);
  badAmount.value = amountCents < 1;
  if (badDate.value || badAmount.value) return;
  try {
    await api(
      current
        ? `/api/ledger/${current.id}`
        : `/api/condos/${props.condoId}/ledger`,
      {
        method: current ? "PUT" : "POST",
        body: {
          ...form.value,
          amountCents,
          entryDate: brToIso(form.value.entryDate),
        },
      },
    );
    toast(t("entrySaved"));
    emit("saved", form.value.entryDate.slice(3));
    emit("close");
  } catch (err) {
    fail(err);
  }
}
const { busy, run } = guarded(save);
</script>
<template>
  <Modal :title="entry ? t('editEntry') : t('newEntry')" @close="emit('close')">
    <form class="form" @submit.prevent="run">
      <div class="form-row">
        <div class="field">
          <span>{{ t("entryKind") }}</span>
          <Picker
            v-model="form.kind"
            :label="t('entryKind')"
            :options="[
              { value: 'expense', label: t('expense') },
              { value: 'income', label: t('income') },
            ]"
          />
        </div>
        <label>{{ t("category") }}<input v-model="form.category" /></label>
      </div>
      <div v-if="categories.length" class="suggestions">
        <button
          v-for="category in categories"
          :key="category"
          type="button"
          class="btn ghost small"
          :aria-pressed="form.category === category"
          @click="form.category = category"
        >
          {{ category }}
        </button>
      </div>
      <label
        >{{ t("description") }}<input v-model="form.description" required
      /></label>
      <div class="form-row">
        <label>
          {{ t("amount") }}
          <MaskInput
            v-model="form.amount"
            :mask="maskMoney"
            inputmode="decimal"
            required
          />
        </label>
        <label>
          {{ t("entryDate") }}
          <MaskInput
            v-model="form.entryDate"
            :mask="maskDate"
            inputmode="numeric"
            required
            :aria-invalid="badDate ? 'true' : undefined"
          />
        </label>
      </div>
      <p v-if="badDate || badAmount" class="field-error" role="alert">
        {{ badDate ? t("invalidDate") : t("minEntry") }}
      </p>
      <div class="form-actions">
        <button type="button" class="btn ghost" @click="emit('close')">
          {{ t("cancel") }}
        </button>
        <button type="submit" class="btn primary" :disabled="busy">
          {{ t("save") }}
        </button>
      </div>
    </form>
  </Modal>
</template>
