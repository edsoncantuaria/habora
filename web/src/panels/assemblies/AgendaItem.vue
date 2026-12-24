<script setup lang="ts">
import UnitPicker from "../../components/UnitPicker.vue";
import { t } from "../../i18n";
import type { Unit } from "../../types";
import { ppmToPct } from "../../ui";
import type { AssemblyItem } from "./types";

defineProps<{
  item: AssemblyItem;
  position: number;
  voting: boolean;
  condoId: string;
  units: Unit[];
  unitId: string;
  busy: boolean;
}>();
const emit = defineEmits<{
  unit: [string];
  vote: [string];
  unitCreated: [];
}>();
const CHOICES = [
  { value: "yes", label: "voteYes" },
  { value: "no", label: "voteNo" },
  { value: "abstain", label: "voteAbstain" },
];
</script>
<template>
  <div class="agenda-item">
    <p>
      <strong>{{ position }}.</strong> {{ item.title }}
    </p>
    <p class="tally">
      {{ t("voteYes") }}: {{ item.tally.yes }} ({{
        ppmToPct(item.tally.yesPpm)
      }}%) · {{ t("voteNo") }}: {{ item.tally.no }} ({{
        ppmToPct(item.tally.noPpm)
      }}%) · {{ t("voteAbstain") }}: {{ item.tally.abstain }} ({{
        ppmToPct(item.tally.abstainPpm)
      }}%)
    </p>
    <div v-if="voting" class="vote-row">
      <div class="filter-picker">
        <UnitPicker
          :model-value="unitId"
          :label="t('voteForUnit')"
          :condo-id="condoId"
          :units="units"
          @update:model-value="(v: string) => emit('unit', v)"
          @created="emit('unitCreated')"
        />
      </div>
      <button
        v-for="choice in CHOICES"
        :key="choice.value"
        type="button"
        class="vote-btn"
        :class="{
          [`active-${choice.value}`]:
            item.votes.find((v) => v.unitId === unitId)?.choice ===
            choice.value,
        }"
        :disabled="busy || !unitId"
        @click="emit('vote', choice.value)"
      >
        {{ t(choice.label) }}
      </button>
    </div>
  </div>
</template>
