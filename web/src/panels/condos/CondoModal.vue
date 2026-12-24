<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { api } from "../../api";
import Disclosure from "../../components/Disclosure.vue";
import MaskInput from "../../components/MaskInput.vue";
import Modal from "../../components/Modal.vue";
import PhotoField from "../../components/PhotoField.vue";
import { guarded } from "../../guard";
import { t } from "../../i18n";
import { isValidTaxId, maskDay, maskPercent, maskTaxId } from "../../lib/masks";
import type { Condo, Plan } from "../../types";
import { bpToPct, fail, pctToBp, toast } from "../../ui";

const props = defineProps<{ condo?: Condo | null; initialName?: string }>();
const emit = defineEmits<{ close: []; saved: [string]; plans: [] }>();
const condo = props.condo;
const form = ref({
  name: condo?.name ?? props.initialName ?? "",
  address: condo?.address ?? "",
  document: condo?.document ?? "",
  photo: condo?.photo ?? "",
  dueDay: String(condo?.dueDay ?? 10),
  finePct: bpToPct(condo?.fineBp ?? 200),
  interestPct: bpToPct(condo?.interestBp ?? 100),
});
const planFull = ref<Plan | null>(null);
// Documento antigo já salvo não trava a edição dos outros campos.
const badDocument = computed(
  () =>
    form.value.document !== (condo?.document ?? "") &&
    !isValidTaxId(form.value.document),
);
const rulesError = computed(() => {
  const day = Number(form.value.dueDay);
  if (!Number.isInteger(day) || day < 1 || day > 28) return t("dueDayRange");
  if (pctToBp(form.value.finePct) > 1000) return t("rateRange");
  if (pctToBp(form.value.interestPct) > 1000) return t("rateRange");
  return "";
});
const rulesSummary = computed(
  () =>
    `${t("dueDay")} ${form.value.dueDay} · ${t("finePct")} ${form.value.finePct} · ${t("interestPct")} ${form.value.interestPct}`,
);

onMounted(async () => {
  if (condo) return;
  try {
    const data = await api<{ current: Plan; usage: { condos: number } }>(
      "/api/plan",
    );
    if (data.usage.condos >= data.current.maxCondos)
      planFull.value = data.current;
  } catch {
    // o servidor ainda valida o limite no envio
  }
});

async function save() {
  if (badDocument.value || rulesError.value) return;
  const { finePct, interestPct, dueDay, ...fields } = form.value;
  try {
    const data = await api<{ condo: Condo }>(
      condo ? `/api/condos/${condo.id}` : "/api/condos",
      {
        method: condo ? "PUT" : "POST",
        body: {
          ...fields,
          dueDay: Number(dueDay),
          fineBp: pctToBp(finePct),
          interestBp: pctToBp(interestPct),
        },
      },
    );
    toast(t("condoSaved"));
    emit("saved", data.condo.id);
    emit("close");
  } catch (err) {
    fail(err);
  }
}
const { busy, run } = guarded(save);
</script>
<template>
  <Modal :title="condo ? t('editCondo') : t('newCondo')" @close="emit('close')">
    <form class="form" @submit.prevent="run">
      <p v-if="planFull" class="notice" role="status">
        {{ t("planCondoFull") }} {{ planFull.name }}.
        <button type="button" class="btn link" @click="emit('plans')">
          {{ t("seePlans") }}
        </button>
      </p>
      <label
        >{{ t("photo") }}<PhotoField v-model="form.photo" :name="form.name"
      /></label>
      <label>{{ t("condoName") }}<input v-model="form.name" required /></label>
      <label>{{ t("address") }}<input v-model="form.address" /></label>
      <label>
        {{ t("document") }}
        <MaskInput
          v-model="form.document"
          :mask="maskTaxId"
          :aria-invalid="badDocument ? 'true' : undefined"
        />
        <span v-if="badDocument" class="field-error" role="alert">{{
          t("invalidDocument")
        }}</span>
      </label>
      <Disclosure
        :title="t('billingRules')"
        :summary="rulesSummary"
        :start-open="Boolean(condo)"
      >
        <div class="form-row three">
          <label>
            {{ t("dueDay") }}
            <MaskInput
              v-model="form.dueDay"
              :mask="maskDay"
              inputmode="numeric"
            />
          </label>
          <label>
            {{ t("finePct") }}
            <MaskInput
              v-model="form.finePct"
              :mask="maskPercent"
              inputmode="decimal"
            />
          </label>
          <label>
            {{ t("interestPct") }}
            <MaskInput
              v-model="form.interestPct"
              :mask="maskPercent"
              inputmode="decimal"
            />
          </label>
        </div>
      </Disclosure>
      <p v-if="rulesError" class="field-error" role="alert">{{ rulesError }}</p>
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
