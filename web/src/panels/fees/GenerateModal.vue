<script setup lang="ts">
import { computed, ref } from "vue";
import { api } from "../../api";
import MaskInput from "../../components/MaskInput.vue";
import Modal from "../../components/Modal.vue";
import { guarded } from "../../guard";
import { t } from "../../i18n";
import { isBrMonth, maskMoney, maskMonth } from "../../lib/masks";
import { useResource } from "../../lib/resource";
import { fetchUnits } from "../../lib/units";
import type { Unit } from "../../types";
import { competenceToIso, fail, parseMoney, ppmToPct } from "../../ui";
import UnitModal from "../condos/UnitModal.vue";

const props = defineProps<{ condoId: string; month: string }>();
const emit = defineEmits<{
  close: [];
  done: [{ month: string; created: number; skipped: number }];
  condos: [];
}>();
const month = ref(props.month);
const budget = ref("");
const units = ref<Unit[]>([]);
const adding = ref(false);
const { ready, error, reload } = useResource(
  () => fetchUnits(props.condoId),
  (data) => (units.value = data.units),
);
const sum = computed(() =>
  units.value.reduce((acc, u) => acc + u.fractionPpm, 0),
);
const blocked = computed(() => ready.value && sum.value === 0);
const invalid = computed(
  () => !isBrMonth(month.value) || parseMoney(budget.value) < 100,
);
const tried = ref(false);

async function generate() {
  tried.value = true;
  if (invalid.value || blocked.value) return;
  try {
    const data = await api<{ created: number; skipped: number }>(
      `/api/condos/${props.condoId}/fees/generate`,
      {
        method: "POST",
        body: {
          competence: competenceToIso(month.value),
          totalCents: parseMoney(budget.value),
        },
      },
    );
    emit("done", { month: month.value, ...data });
    emit("close");
  } catch (err) {
    fail(err);
  }
}
const { busy, run } = guarded(generate);
</script>
<template>
  <Modal :title="t('generateFees')" @close="emit('close')">
    <form class="form" @submit.prevent="run">
      <p v-if="error" class="field-error" role="alert">
        {{ error }}
        <button type="button" class="btn link" @click="reload">
          {{ t("retry") }}
        </button>
      </p>
      <div v-if="ready && units.length === 0" class="notice">
        <p>{{ t("needUnits") }}</p>
        <button type="button" class="btn ghost" @click="adding = true">
          {{ t("newUnit") }}
        </button>
      </div>
      <div v-else-if="blocked" class="notice">
        <p>{{ t("needFractions") }}</p>
        <button type="button" class="btn ghost" @click="emit('condos')">
          {{ t("tabCondos") }}
        </button>
      </div>
      <p v-else-if="ready" class="hint">
        {{ units.length }} {{ t("unitsLimit") }} · {{ t("fractionSum") }}
        {{ ppmToPct(sum) }}%
      </p>
      <label>
        {{ t("competence") }}
        <MaskInput
          v-model="month"
          :mask="maskMonth"
          inputmode="numeric"
          required
        />
      </label>
      <label>
        {{ t("monthBudget") }}
        <MaskInput
          v-model="budget"
          :mask="maskMoney"
          inputmode="decimal"
          required
        />
      </label>
      <p v-if="tried && invalid" class="field-error" role="alert">
        {{ isBrMonth(month) ? t("minAmount") : t("invalidMonth") }}
      </p>
      <div class="form-actions">
        <button type="button" class="btn ghost" @click="emit('close')">
          {{ t("cancel") }}
        </button>
        <button type="submit" class="btn primary" :disabled="busy || blocked">
          {{ t("generate") }}
        </button>
      </div>
    </form>
  </Modal>
  <UnitModal
    v-if="adding"
    :condo-id="condoId"
    @close="adding = false"
    @saved="reload"
  />
</template>
