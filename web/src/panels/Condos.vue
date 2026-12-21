<script setup lang="ts">
import { guarded } from "../guard";
import { computed, onMounted, ref, watch } from "vue";
import { api } from "../api";
import Modal from "../components/Modal.vue";
import PhotoField from "../components/PhotoField.vue";
import { t } from "../i18n";
import { START_KEY } from "../ui";
import type { Condo, Unit } from "../types";
import { vTip } from "../tooltip";
import Residents from "./Residents.vue";
import {
  bpToPct,
  fail,
  initials,
  parsePctToPpm,
  pctToBp,
  ppmToPct,
} from "../ui";

const props = defineProps<{ condos: Condo[]; selectedId: string }>();
const emit = defineEmits<{ changed: []; select: [string] }>();
const units = ref<Unit[]>([]);
const search = ref("");
const modal = ref<"" | "condo" | "unit" | "delete" | "delete-unit">("");
const detailTab = ref<"units" | "residents">("units");
const pendingUnit = ref<Unit | null>(null);
const editingCondo = ref<Condo | null>(null);
const editingUnit = ref<Unit | null>(null);
const form = ref<Record<string, string>>({});

const selected = computed(
  () => props.condos.find((c) => c.id === props.selectedId) ?? null,
);
const fractionSum = computed(() =>
  units.value.reduce((acc, u) => acc + u.fractionPpm, 0),
);
const filteredUnits = computed(() =>
  units.value.filter((u) =>
    `${u.block} ${u.label}`.toLowerCase().includes(search.value.toLowerCase()),
  ),
);

async function loadDetail() {
  if (!props.selectedId) {
    units.value = [];
    return;
  }
  try {
    const data = await api<{ units: Unit[] }>(
      `/api/condos/${props.selectedId}/units`,
    );
    units.value = data.units;
  } catch (err) {
    fail(err);
  }
}
watch(() => props.selectedId, loadDetail);
onMounted(() => {
  void loadDetail();
  const starter = sessionStorage.getItem(START_KEY);
  if (starter === null) return;
  sessionStorage.removeItem(START_KEY);
  openCondo(null);
  form.value.name = starter;
});

function openCondo(condo: Condo | null) {
  editingCondo.value = condo;
  form.value = condo
    ? {
        name: condo.name,
        address: condo.address,
        document: condo.document,
        photo: condo.photo,
        dueDay: String(condo.dueDay),
        finePct: bpToPct(condo.fineBp),
        interestPct: bpToPct(condo.interestBp),
      }
    : {
        name: "",
        address: "",
        document: "",
        photo: "",
        dueDay: "10",
        finePct: "2",
        interestPct: "1",
      };
  modal.value = "condo";
}
async function saveCondo() {
  try {
    const body = {
      name: form.value.name,
      address: form.value.address,
      document: form.value.document,
      photo: form.value.photo,
      dueDay: Number(form.value.dueDay),
      fineBp: pctToBp(form.value.finePct),
      interestBp: pctToBp(form.value.interestPct),
    };
    if (editingCondo.value) {
      await api(`/api/condos/${editingCondo.value.id}`, {
        method: "PUT",
        body,
      });
    } else {
      const data = await api<{ condo: Condo }>("/api/condos", {
        method: "POST",
        body,
      });
      emit("select", data.condo.id);
    }
    modal.value = "";
    emit("changed");
    await loadDetail();
  } catch (err) {
    fail(err);
  }
}
async function deleteCondo() {
  if (!selected.value) return;
  try {
    await api(`/api/condos/${selected.value.id}`, { method: "DELETE" });
    modal.value = "";
    emit("select", "");
    emit("changed");
  } catch (err) {
    fail(err);
  }
}
function openUnit(unit: Unit | null) {
  editingUnit.value = unit;
  form.value = unit
    ? {
        label: unit.label,
        block: unit.block,
        fractionPct: ppmToPct(unit.fractionPpm),
      }
    : { label: "", block: "", fractionPct: "" };
  modal.value = "unit";
}
async function saveUnit() {
  if (!selected.value) return;
  try {
    const body = {
      label: form.value.label,
      block: form.value.block,
      fractionPpm: parsePctToPpm(form.value.fractionPct),
    };
    if (editingUnit.value)
      await api(`/api/units/${editingUnit.value.id}`, { method: "PUT", body });
    else
      await api(`/api/condos/${selected.value.id}/units`, {
        method: "POST",
        body,
      });
    modal.value = "";
    emit("changed");
    await loadDetail();
  } catch (err) {
    fail(err);
  }
}
function askDeleteUnit(unit: Unit) {
  pendingUnit.value = unit;
  modal.value = "delete-unit";
}
async function doDeleteUnit() {
  if (!pendingUnit.value) return;
  try {
    await api(`/api/units/${pendingUnit.value.id}`, { method: "DELETE" });
    modal.value = "";
    pendingUnit.value = null;
    emit("changed");
    await loadDetail();
  } catch (err) {
    fail(err);
  }
}
const { busy: saveCondoBusy, run: saveCondoRun } = guarded(saveCondo);
const { busy: saveUnitBusy, run: saveUnitRun } = guarded(saveUnit);
</script>
<template>
  <div>
    <div class="page-head">
      <h1>{{ t("tabCondos") }}</h1>
      <span class="spacer" />
      <button type="button" class="btn primary" @click="openCondo(null)">
        {{ t("newCondo") }}
      </button>
    </div>
    <div class="split">
      <div class="panel">
        <div v-if="condos.length === 0" class="empty">
          <p>{{ t("noCondoYet") }}</p>
          <p style="margin-top: 12px">
            <button type="button" class="btn primary" @click="openCondo(null)">
              {{ t("newCondo") }}
            </button>
          </p>
        </div>
        <button
          v-for="condo in condos"
          :key="condo.id"
          type="button"
          class="list-item"
          :class="{ selected: condo.id === selectedId }"
          @click="emit('select', condo.id)"
        >
          <span class="thumb">
            <img v-if="condo.photo" :src="condo.photo" :alt="condo.name" />
            <span v-else>{{ initials(condo.name) }}</span>
          </span>
          <span>
            <span class="cell-main">{{ condo.name }}</span><br />
            <span class="cell-sub"
              >{{ condo.units ?? 0 }} {{ t("units") }}</span
            >
          </span>
        </button>
      </div>

      <div v-if="selected" class="stack">
        <div class="panel panel-pad">
          <img
            v-if="selected.photo"
            class="detail-photo"
            :src="selected.photo"
            :alt="selected.name"
          />
          <div class="section-title" style="margin-top: 12px">
            <h2>{{ selected.name }}</h2>
            <span class="spacer" />
            <button
              type="button"
              class="btn ghost small"
              @click="openCondo(selected)"
            >
              {{ t("editCondo") }}
            </button>
            <button
              type="button"
              class="btn link danger"
              @click="modal = 'delete'"
            >
              {{ t("delete") }}
            </button>
          </div>
          <dl class="kv">
            <dt>{{ t("address") }}</dt>
            <dd>{{ selected.address || "—" }}</dd>
            <dt>{{ t("document") }}</dt>
            <dd>{{ selected.document || "—" }}</dd>
            <dt>{{ t("dueDay") }}</dt>
            <dd>{{ selected.dueDay }}</dd>
            <dt>{{ t("finePct") }} / {{ t("interestPct") }}</dt>
            <dd>
              {{ bpToPct(selected.fineBp) }}% /
              {{ bpToPct(selected.interestBp) }}%
            </dd>
            <dt>{{ t("fractionSum") }}</dt>
            <dd v-if="fractionSum !== 1000000">
              <button
                type="button"
                class="exception-chip"
                v-tip:top="t('fractionSumOff')"
                @click="detailTab = 'units'"
              >
                <span class="dot error" />{{ t("fractionSum") }} ·
                {{ ppmToPct(fractionSum) }}%
              </button>
            </dd>
            <dd v-else>{{ ppmToPct(fractionSum) }}%</dd>
          </dl>
        </div>

        <div class="detail-tabs">
          <button
            type="button"
            class="tab"
            :class="{ active: detailTab === 'units' }"
            @click="detailTab = 'units'"
          >
            {{ t("units") }}
          </button>
          <button
            type="button"
            class="tab"
            :class="{ active: detailTab === 'residents' }"
            @click="detailTab = 'residents'"
          >
            {{ t("residents") }}
          </button>
        </div>

        <div v-if="detailTab === 'units'" class="panel">
          <div class="panel-pad" style="padding-bottom: 10px">
            <div class="section-title">
              <h2>{{ t("units") }}</h2>
              <span class="spacer" />
              <input
                v-model="search"
                class="search-input"
                :placeholder="t('search')"
                :aria-label="t('search')"
              />
              <button
                type="button"
                class="btn ghost small"
                @click="openUnit(null)"
              >
                {{ t("newUnit") }}
              </button>
            </div>
          </div>
          <div v-if="units.length === 0" class="empty">
            <p>{{ t("emptyUnits") }}</p>
            <p style="margin-top: 12px">
              <button type="button" class="btn primary" @click="openUnit(null)">
                {{ t("newUnit") }}
              </button>
            </p>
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
                <tr v-for="unit in filteredUnits" :key="unit.id">
                  <td class="cell-main">{{ unit.label }}</td>
                  <td>{{ unit.block || "—" }}</td>
                  <td class="num">{{ ppmToPct(unit.fractionPpm) }}%</td>
                  <td class="num">
                    <button
                      type="button"
                      class="btn link"
                      @click="openUnit(unit)"
                    >
                      {{ t("editUnit") }}
                    </button>
                    <button
                      type="button"
                      class="btn link danger"
                      @click="askDeleteUnit(unit)"
                    >
                      {{ t("delete") }}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <Residents
          v-if="detailTab === 'residents'"
          :condo-id="selected.id"
          :units="units"
          @changed="emit('changed')"
        />
      </div>
      <div v-else class="panel empty">
        <p>{{ t("noCondoYet") }}</p>
        <p style="margin-top: 12px">
          <button type="button" class="btn primary" @click="openCondo(null)">
            {{ t("newCondo") }}
          </button>
        </p>
      </div>
    </div>

    <Modal
      v-if="modal === 'condo'"
      :title="editingCondo ? t('editCondo') : t('newCondo')"
      @close="modal = ''"
    >
      <form class="form" @submit.prevent="saveCondoRun">
        <label
          >{{ t("photo") }}<PhotoField v-model="form.photo" :name="form.name"
        /></label>
        <label
          >{{ t("condoName") }}<input v-model="form.name" required
        /></label>
        <label>{{ t("address") }}<input v-model="form.address" /></label>
        <div class="form-row">
          <label>{{ t("document") }}<input v-model="form.document" /></label>
          <label
            >{{ t("dueDay")
            }}<input v-model="form.dueDay" inputmode="numeric" required
          /></label>
        </div>
        <div class="form-row">
          <label
            >{{ t("finePct")
            }}<input v-model="form.finePct" inputmode="decimal" required
          /></label>
          <label
            >{{ t("interestPct")
            }}<input v-model="form.interestPct" inputmode="decimal" required
          /></label>
        </div>
        <div class="form-actions">
          <button type="button" class="btn ghost" @click="modal = ''">
            {{ t("cancel") }}
          </button>
          <button type="submit" class="btn primary" :disabled="saveCondoBusy">
            {{ t("save") }}
          </button>
        </div>
      </form>
    </Modal>

    <Modal
      v-if="modal === 'unit'"
      :title="editingUnit ? t('editUnit') : t('newUnit')"
      @close="modal = ''"
    >
      <form class="form" @submit.prevent="saveUnitRun">
        <div class="form-row">
          <label
            >{{ t("unitLabel") }}<input v-model="form.label" required
          /></label>
          <label>{{ t("block") }}<input v-model="form.block" /></label>
        </div>
        <label
          >{{ t("fractionPct")
          }}<input v-model="form.fractionPct" inputmode="decimal" required
        /></label>
        <div class="form-actions">
          <button type="button" class="btn ghost" @click="modal = ''">
            {{ t("cancel") }}
          </button>
          <button type="submit" class="btn primary" :disabled="saveUnitBusy">
            {{ t("save") }}
          </button>
        </div>
      </form>
    </Modal>

    <Modal v-if="modal === 'delete'" :title="t('delete')" @close="modal = ''">
      <p>{{ t("confirmDeleteCondo") }}</p>
      <div class="form-actions" style="margin-top: 16px">
        <button type="button" class="btn ghost" @click="modal = ''">
          {{ t("cancel") }}
        </button>
        <button type="button" class="btn primary" @click="deleteCondo">
          {{ t("delete") }}
        </button>
      </div>
    </Modal>

    <Modal
      v-if="modal === 'delete-unit'"
      :title="t('delete')"
      @close="modal = ''"
    >
      <p>{{ t("confirmDeleteUnit") }}</p>
      <div class="form-actions" style="margin-top: 16px">
        <button type="button" class="btn ghost" @click="modal = ''">
          {{ t("cancel") }}
        </button>
        <button type="button" class="btn primary" @click="doDeleteUnit">
          {{ t("delete") }}
        </button>
      </div>
    </Modal>
  </div>
</template>
