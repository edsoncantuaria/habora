<script setup lang="ts">
import { computed, ref } from "vue";
import { Download } from "lucide-vue-next";
import { api } from "../api";
import LoadState from "../components/LoadState.vue";
import Picker from "../components/Picker.vue";
import Tabs from "../components/Tabs.vue";
import { guarded } from "../guard";
import { t } from "../i18n";
import { downloadCsv } from "../lib/csv";
import { useResource } from "../lib/resource";
import { fetchUnits, unitName } from "../lib/units";
import type { Resident, Unit } from "../types";
import { dateTime, fail, toast } from "../ui";
import PackageModal from "./gate/PackageModal.vue";
import PackageTable from "./gate/PackageTable.vue";
import VisitorModal from "./gate/VisitorModal.vue";
import VisitorTable from "./gate/VisitorTable.vue";
import type { Pkg, Visitor } from "./gate/types";

const props = defineProps<{ condoId: string; startView?: string }>();
/** Vindo de um aviso: abre a aba contada, só com o que está pendente. */
const asked = ["visitors", "packages"].includes(props.startView ?? "")
  ? props.startView
  : "";
const visitors = ref<Visitor[]>([]);
const packages = ref<Pkg[]>([]);
const units = ref<Unit[]>([]);
const residents = ref<Resident[]>([]);
const modal = ref<"" | "visitor" | "package">("");
const view = ref(asked || "visitors");
const search = ref("");
const state = ref(asked ? "pending" : "all");

const { loading, ready, error, reload } = useResource(
  () =>
    Promise.all([
      api<{ visitors: Visitor[]; packages: Pkg[] }>(
        `/api/condos/${props.condoId}/gate`,
      ),
      fetchUnits(props.condoId),
    ]),
  ([gate, detail]) => {
    visitors.value = gate.visitors;
    packages.value = gate.packages;
    units.value = detail.units;
    residents.value = detail.residents;
  },
);

function matches(text: (string | null)[], done: boolean): boolean {
  if (state.value !== "all" && done !== (state.value === "done")) return false;
  const term = search.value.trim().toLowerCase();
  return text.join(" ").toLowerCase().includes(term);
}
const visitorRows = computed(() =>
  visitors.value.filter((v) =>
    matches(
      [v.name, v.document, v.purpose, v.block, v.unitLabel],
      Boolean(v.exitedAt),
    ),
  ),
);
const packageRows = computed(() =>
  packages.value.filter((p) =>
    matches(
      [p.description, p.carrier, p.receivedBy, p.block, p.unitLabel],
      Boolean(p.deliveredAt),
    ),
  ),
);
const stateOptions = computed(() => {
  const isVisitor = view.value === "visitors";
  return [
    { value: "all", label: t("allStatuses") },
    { value: "pending", label: t(isVisitor ? "inside" : "waiting") },
    { value: "done", label: t(isVisitor ? "exitedAt" : "delivered") },
  ];
});

const { busy, run: act } = guarded(async (path: string, message: string) => {
  try {
    await api(path, { method: "POST" });
    toast(message);
    await reload();
  } catch (err) {
    fail(err);
  }
});
function onSaved(tab: string) {
  view.value = tab;
  search.value = "";
  state.value = "all";
  void reload();
}
const place = (row: { block: string | null; unitLabel: string | null }) =>
  row.unitLabel ? unitName({ block: row.block, label: row.unitLabel }) : "";
function exportCsv() {
  if (view.value === "visitors")
    downloadCsv(t("visitors"), [
      [
        t("visitorName"),
        t("visitorDocument"),
        t("unit"),
        t("purpose"),
        t("enteredAt"),
        t("exitedAt"),
      ],
      ...visitorRows.value.map((v) => [
        v.name,
        v.document,
        place(v),
        v.purpose,
        dateTime(v.enteredAt),
        v.exitedAt ? dateTime(v.exitedAt) : "",
      ]),
    ]);
  else
    downloadCsv(t("packages"), [
      [
        t("packageDescription"),
        t("unit"),
        t("carrier"),
        t("receivedBy"),
        t("receivedAt"),
        t("deliveredAt"),
      ],
      ...packageRows.value.map((p) => [
        p.description,
        place(p),
        p.carrier,
        p.receivedBy,
        dateTime(p.receivedAt),
        p.deliveredAt ? dateTime(p.deliveredAt) : "",
      ]),
    ]);
}
</script>
<template>
  <div>
    <div class="page-head">
      <h1>{{ t("tabGate") }}</h1>
      <span class="spacer" />
      <button
        type="button"
        class="btn primary"
        @click="modal = view === 'visitors' ? 'visitor' : 'package'"
      >
        {{ t(view === "visitors" ? "newVisitor" : "newPackage") }}
      </button>
    </div>
    <Tabs
      v-model="view"
      :label="t('tabGate')"
      :items="[
        { value: 'visitors', label: t('visitors') },
        { value: 'packages', label: t('packages') },
      ]"
      @update:model-value="state = 'all'"
    />
    <LoadState :ready="ready" :loading="loading" :error="error" @retry="reload">
      <div class="toolbar">
        <input
          v-model="search"
          class="search-input"
          :placeholder="t('search')"
          :aria-label="t('search')"
        />
        <div class="filter-picker">
          <Picker
            v-model="state"
            :label="t('status')"
            :options="stateOptions"
          />
        </div>
        <span class="spacer" />
        <button
          v-if="view === 'visitors' ? visitorRows.length : packageRows.length"
          type="button"
          class="btn ghost small"
          @click="exportCsv"
        >
          <Download :size="13" aria-hidden="true" />CSV
        </button>
      </div>
      <div v-if="view === 'visitors'" class="panel">
        <div v-if="visitors.length === 0" class="empty">
          <p>{{ t("emptyVisitors") }}</p>
          <p class="empty-cta">
            <button
              type="button"
              class="btn primary"
              @click="modal = 'visitor'"
            >
              {{ t("newVisitor") }}
            </button>
          </p>
        </div>
        <div v-else-if="!visitorRows.length" class="empty">
          {{ t("noResults") }}
        </div>
        <VisitorTable
          v-else
          :rows="visitorRows"
          :busy="busy"
          @exit="(v) => act(`/api/visitors/${v.id}/exit`, t('exitSaved'))"
        />
      </div>
      <div v-else class="panel">
        <div v-if="packages.length === 0" class="empty">
          <p>{{ t("emptyPackages") }}</p>
          <p class="empty-cta">
            <button
              type="button"
              class="btn primary"
              @click="modal = 'package'"
            >
              {{ t("newPackage") }}
            </button>
          </p>
        </div>
        <div v-else-if="!packageRows.length" class="empty">
          {{ t("noResults") }}
        </div>
        <PackageTable
          v-else
          :rows="packageRows"
          :busy="busy"
          @deliver="
            (p) => act(`/api/packages/${p.id}/deliver`, t('deliverySaved'))
          "
        />
      </div>
    </LoadState>

    <VisitorModal
      v-if="modal === 'visitor'"
      :condo-id="condoId"
      :units="units"
      :residents="residents"
      @close="modal = ''"
      @saved="onSaved('visitors')"
      @unit-created="reload"
    />
    <PackageModal
      v-if="modal === 'package'"
      :condo-id="condoId"
      :units="units"
      :residents="residents"
      @close="modal = ''"
      @saved="onSaved('packages')"
      @unit-created="reload"
    />
  </div>
</template>
