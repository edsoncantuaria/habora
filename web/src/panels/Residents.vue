<script setup lang="ts">
import { computed, ref } from "vue";
import { Download } from "lucide-vue-next";
import { api } from "../api";
import ConfirmModal from "../components/ConfirmModal.vue";
import Picker from "../components/Picker.vue";
import { t } from "../i18n";
import { downloadCsv } from "../lib/csv";
import { digits, maskPhone, telHref } from "../lib/masks";
import { unitName } from "../lib/units";
import type { Resident, Unit } from "../types";
import { fail, initials, toast } from "../ui";
import ResidentModal from "./condos/ResidentModal.vue";

const props = defineProps<{
  condoId: string;
  units: Unit[];
  residents: Resident[];
}>();
const emit = defineEmits<{ changed: [] }>();
const editing = ref<{ resident: Resident | null } | null>(null);
const removing = ref<Resident | null>(null);
const search = ref("");
const role = ref("all");

const nameOf = (unitId: string) => {
  const unit = props.units.find((u) => u.id === unitId);
  return unit ? unitName(unit) : "—";
};
const filtered = computed(() => {
  const term = search.value.trim().toLowerCase();
  // Termo numérico também casa com telefone e documento sem a máscara.
  const number = /^[\d ()./+-]+$/.test(term) ? digits(term) : "";
  return props.residents.filter((r) => {
    if (role.value !== "all" && r.role !== role.value) return false;
    const text =
      `${r.name} ${r.email} ${r.phone} ${r.document} ${nameOf(r.unitId)}`.toLowerCase();
    if (text.includes(term)) return true;
    return (
      number !== "" &&
      (digits(r.phone).includes(number) || digits(r.document).includes(number))
    );
  });
});
function exportCsv() {
  downloadCsv(t("residents"), [
    [t("residentName"), t("unit"), t("role"), t("phone"), t("email")],
    ...filtered.value.map((r) => [
      r.name,
      nameOf(r.unitId),
      t(r.role),
      maskPhone(r.phone),
      r.email,
    ]),
  ]);
}
async function remove() {
  try {
    await api(`/api/residents/${removing.value?.id}`, { method: "DELETE" });
    toast(t("residentRemoved"));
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
        <h2>{{ t("residents") }}</h2>
        <span class="spacer" />
        <button
          v-if="residents.length"
          type="button"
          class="btn ghost small"
          @click="exportCsv"
        >
          <Download :size="13" aria-hidden="true" />CSV
        </button>
        <button
          type="button"
          class="btn primary small"
          @click="editing = { resident: null }"
        >
          {{ t("newResident") }}
        </button>
      </div>
      <div v-if="residents.length" class="toolbar">
        <input
          v-model="search"
          class="search-input"
          :placeholder="t('searchResidents')"
          :aria-label="t('search')"
        />
        <div class="filter-picker">
          <Picker
            v-model="role"
            :label="t('role')"
            :options="[
              { value: 'all', label: t('allRoles') },
              { value: 'owner', label: t('owner') },
              { value: 'tenant', label: t('tenant') },
            ]"
          />
        </div>
      </div>
    </div>
    <div v-if="residents.length === 0" class="empty">
      <p>{{ t("emptyResidents") }}</p>
      <p class="empty-cta">
        <button
          type="button"
          class="btn primary"
          @click="editing = { resident: null }"
        >
          {{ t("newResident") }}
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
            <th>{{ t("residentName") }}</th>
            <th>{{ t("unit") }}</th>
            <th>{{ t("role") }}</th>
            <th>{{ t("phone") }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="resident in filtered" :key="resident.id">
            <td>
              <span class="row">
                <span class="thumb round small">
                  <img
                    v-if="resident.photo"
                    :src="resident.photo"
                    :alt="resident.name"
                  />
                  <span v-else>{{ initials(resident.name) }}</span>
                </span>
                <span class="cell-main">{{ resident.name }}</span>
              </span>
            </td>
            <td>{{ nameOf(resident.unitId) }}</td>
            <td>{{ t(resident.role) }}</td>
            <td class="nowrap">
              <a v-if="resident.phone" :href="telHref(resident.phone)">{{
                maskPhone(resident.phone)
              }}</a>
              <template v-else>—</template>
            </td>
            <td class="num nowrap">
              <button
                type="button"
                class="btn link"
                @click="editing = { resident }"
              >
                {{ t("editResident") }}
              </button>
              <button
                type="button"
                class="btn link danger"
                @click="removing = resident"
              >
                {{ t("delete") }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <ResidentModal
      v-if="editing"
      :condo-id="condoId"
      :units="units"
      :resident="editing.resident"
      @close="editing = null"
      @saved="emit('changed')"
      @unit-created="emit('changed')"
    />
    <ConfirmModal
      v-if="removing"
      :title="t('delete')"
      :message="`${t('confirmDeleteResident')} ${removing.name}`"
      :confirm-label="t('delete')"
      :run="remove"
      danger
      @close="removing = null"
    />
  </div>
</template>
