<script setup lang="ts">
import { computed, ref } from "vue";
import { api } from "../../api";
import ConfirmModal from "../../components/ConfirmModal.vue";
import { t } from "../../i18n";
import type { Resident, Unit } from "../../types";
import { fail, ppmToPct, toast } from "../../ui";
import UnitModal from "./UnitModal.vue";
import UnitSheet from "./UnitSheet.vue";

const props = defineProps<{
  condoId: string;
  units: Unit[];
  residents: Resident[];
}>();
const emit = defineEmits<{ changed: [] }>();
const search = ref("");
const editing = ref<{ unit: Unit | null } | null>(null);
const removing = ref<Unit | null>(null);
const sheet = ref<Unit | null>(null);

const filtered = computed(() => {
  const term = search.value.trim().toLowerCase();
  return props.units.filter((u) => {
    const names = props.residents
      .filter((r) => r.unitId === u.id)
      .map((r) => r.name)
      .join(" ");
    return `${u.block} ${u.label} ${names}`.toLowerCase().includes(term);
  });
});
async function remove() {
  try {
    await api(`/api/units/${removing.value?.id}`, { method: "DELETE" });
    toast(t("unitRemoved"));
    emit("changed");
  } catch (err) {
    fail(err);
  }
}
</script>
<template>
  <div class="panel">
    <div class="panel-pad panel-head">
      <div class="section-title">
        <h2>{{ t("units") }}</h2>
        <span class="spacer" />
        <input
          v-if="units.length"
          v-model="search"
          class="search-input"
          :placeholder="t('searchUnits')"
          :aria-label="t('search')"
        />
        <button
          type="button"
          class="btn primary small"
          @click="editing = { unit: null }"
        >
          {{ t("newUnit") }}
        </button>
      </div>
    </div>
    <div v-if="units.length === 0" class="empty">
      <p>{{ t("emptyUnits") }}</p>
      <p class="empty-cta">
        <button
          type="button"
          class="btn primary"
          @click="editing = { unit: null }"
        >
          {{ t("newUnit") }}
        </button>
      </p>
    </div>
    <div v-else-if="filtered.length === 0" class="empty">
      {{ t("noResults") }}
    </div>
    <div v-else class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{{ t("unit") }}</th>
            <th>{{ t("block") }}</th>
            <th class="num">{{ t("fraction") }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="unit in filtered" :key="unit.id">
            <td class="cell-main">{{ unit.label }}</td>
            <td>{{ unit.block || "—" }}</td>
            <td class="num">{{ ppmToPct(unit.fractionPpm) }}%</td>
            <td class="num">
              <button type="button" class="btn link" @click="sheet = unit">
                {{ t("unitHistory") }}
              </button>
              <button
                type="button"
                class="btn link"
                @click="editing = { unit }"
              >
                {{ t("editUnit") }}
              </button>
              <button
                type="button"
                class="btn link danger"
                @click="removing = unit"
              >
                {{ t("delete") }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <UnitModal
      v-if="editing"
      :condo-id="condoId"
      :unit="editing.unit"
      @close="editing = null"
      @saved="emit('changed')"
    />
    <UnitSheet
      v-if="sheet"
      :condo-id="condoId"
      :unit="sheet"
      :residents="residents"
      @close="sheet = null"
    />
    <ConfirmModal
      v-if="removing"
      :title="t('delete')"
      :message="t('confirmDeleteUnit')"
      :confirm-label="t('delete')"
      :run="remove"
      danger
      @close="removing = null"
    />
  </div>
</template>
