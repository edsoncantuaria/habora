<script setup lang="ts">
import { guarded } from "../guard";
import { onMounted, ref, watch } from "vue";
import { api } from "../api";
import Modal from "../components/Modal.vue";
import PhotoField from "../components/PhotoField.vue";
import Picker from "../components/Picker.vue";
import { t } from "../i18n";
import type { Resident, Unit } from "../types";
import { fail, initials } from "../ui";

const props = defineProps<{ condoId: string; units: Unit[] }>();
const emit = defineEmits<{ changed: [] }>();
const residents = ref<Resident[]>([]);
const modal = ref(false);
const editing = ref<Resident | null>(null);
const form = ref<Record<string, string>>({});

async function load() {
  if (!props.condoId) return;
  try {
    const data = await api<{ residents: Resident[] }>(
      `/api/condos/${props.condoId}/units`,
    );
    residents.value = data.residents;
  } catch (err) {
    fail(err);
  }
}
watch(() => props.condoId, load);
onMounted(load);

function unitName(unitId: string): string {
  const unit = props.units.find((u) => u.id === unitId);
  return unit ? `${unit.block ? unit.block + " · " : ""}${unit.label}` : "—";
}
function open(resident: Resident | null) {
  editing.value = resident;
  form.value = resident
    ? { ...resident }
    : {
        name: "",
        unitId: props.units[0]?.id ?? "",
        role: "owner",
        email: "",
        phone: "",
        document: "",
        photo: "",
      };
  modal.value = true;
}
async function save() {
  try {
    if (editing.value)
      await api(`/api/residents/${editing.value.id}`, {
        method: "PUT",
        body: form.value,
      });
    else
      await api(`/api/condos/${props.condoId}/residents`, {
        method: "POST",
        body: form.value,
      });
    modal.value = false;
    emit("changed");
    await load();
  } catch (err) {
    fail(err);
  }
}
async function remove(resident: Resident) {
  try {
    await api(`/api/residents/${resident.id}`, { method: "DELETE" });
    emit("changed");
    await load();
  } catch (err) {
    fail(err);
  }
}
const { busy: saveBusy, run: saveRun } = guarded(save);
</script>
<template>
  <div class="panel">
    <div class="panel-pad" style="padding-bottom: 10px">
      <div class="section-title">
        <h2>{{ t("residents") }}</h2>
        <span class="spacer" />
        <button
          type="button"
          class="btn primary small"
          :disabled="units.length === 0"
          @click="open(null)"
        >
          {{ t("newResident") }}
        </button>
      </div>
    </div>
    <div v-if="residents.length === 0" class="empty">
      <p>{{ t("emptyResidents") }}</p>
      <p style="margin-top: 12px">
        <button
          type="button"
          class="btn primary"
          :disabled="units.length === 0"
          @click="open(null)"
        >
          {{ t("newResident") }}
        </button>
      </p>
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
          <tr v-for="resident in residents" :key="resident.id">
            <td>
              <span class="row">
                <span class="thumb round" style="width: 32px; height: 32px">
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
            <td>{{ unitName(resident.unitId) }}</td>
            <td>{{ t(resident.role) }}</td>
            <td>{{ resident.phone || "—" }}</td>
            <td class="num">
              <button type="button" class="btn link" @click="open(resident)">
                {{ t("editResident") }}
              </button>
              <button
                type="button"
                class="btn link danger"
                @click="remove(resident)"
              >
                {{ t("delete") }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <Modal
      v-if="modal"
      :title="editing ? t('editResident') : t('newResident')"
      @close="modal = false"
    >
      <form class="form" @submit.prevent="saveRun">
        <label>
          {{ t("photo") }}
          <PhotoField v-model="form.photo" :name="form.name" round />
        </label>
        <label
          >{{ t("residentName") }}<input v-model="form.name" required
        /></label>
        <div class="form-row">
          <label>
            {{ t("unit") }}
            <Picker
              v-model="form.unitId"
              :label="t('unit')"
              :options="
                units.map((u) => ({
                  value: u.id,
                  label: `${u.block ? u.block + ' · ' : ''}${u.label}`,
                }))
              "
            />
          </label>
          <label>
            {{ t("role") }}
            <Picker
              v-model="form.role"
              :label="t('role')"
              :options="[
                { value: 'owner', label: t('owner') },
                { value: 'tenant', label: t('tenant') },
              ]"
            />
          </label>
        </div>
        <div class="form-row">
          <label
            >{{ t("email") }}<input v-model="form.email" type="email"
          /></label>
          <label>{{ t("phone") }}<input v-model="form.phone" /></label>
        </div>
        <label>{{ t("document") }}<input v-model="form.document" /></label>
        <div class="form-actions">
          <button type="button" class="btn ghost" @click="modal = false">
            {{ t("cancel") }}
          </button>
          <button type="submit" class="btn primary" :disabled="saveBusy">
            {{ t("save") }}
          </button>
        </div>
      </form>
    </Modal>
  </div>
</template>
