<script setup lang="ts">
import { guarded } from "../guard";
import { onMounted, ref, watch } from "vue";
import { api } from "../api";
import Modal from "../components/Modal.vue";
import Picker from "../components/Picker.vue";
import RowMenu from "../components/RowMenu.vue";
import { t } from "../i18n";
import type { Unit } from "../types";
import { dateTime, fail } from "../ui";

interface Visitor {
  id: string;
  unitLabel: string | null;
  block: string | null;
  name: string;
  document: string;
  purpose: string;
  enteredAt: string;
  exitedAt: string;
}
interface Pkg {
  id: string;
  unitLabel: string;
  block: string;
  description: string;
  carrier: string;
  receivedBy: string;
  receivedAt: string;
  deliveredAt: string;
}
const props = defineProps<{ condoId: string }>();
const visitors = ref<Visitor[]>([]);
const packages = ref<Pkg[]>([]);
const units = ref<Unit[]>([]);
const modal = ref<"" | "visitor" | "package">("");
const visitorForm = ref({ name: "", document: "", purpose: "", unitId: "" });
const packageForm = ref({
  description: "",
  carrier: "",
  receivedBy: "",
  unitId: "",
});

async function load() {
  if (!props.condoId) return;
  try {
    const data = await api<{ visitors: Visitor[]; packages: Pkg[] }>(
      `/api/condos/${props.condoId}/gate`,
    );
    visitors.value = data.visitors;
    packages.value = data.packages;
    const detail = await api<{ units: Unit[] }>(
      `/api/condos/${props.condoId}/units`,
    );
    units.value = detail.units;
    if (!packageForm.value.unitId)
      packageForm.value.unitId = units.value[0]?.id ?? "";
  } catch (err) {
    fail(err);
  }
}
watch(() => props.condoId, load);
onMounted(load);

async function createVisitor() {
  try {
    await api(`/api/condos/${props.condoId}/visitors`, {
      method: "POST",
      body: { ...visitorForm.value, unitId: visitorForm.value.unitId || null },
    });
    modal.value = "";
    visitorForm.value = { name: "", document: "", purpose: "", unitId: "" };
    await load();
  } catch (err) {
    fail(err);
  }
}
async function createPackage() {
  try {
    await api(`/api/condos/${props.condoId}/packages`, {
      method: "POST",
      body: packageForm.value,
    });
    modal.value = "";
    packageForm.value = {
      ...packageForm.value,
      description: "",
      carrier: "",
      receivedBy: "",
    };
    await load();
  } catch (err) {
    fail(err);
  }
}
async function act(path: string) {
  try {
    await api(path, { method: "POST" });
    await load();
  } catch (err) {
    fail(err);
  }
}
const unitOptions = () =>
  units.value.map((u) => ({
    value: u.id,
    label: `${u.block ? u.block + " · " : ""}${u.label}`,
  }));
const { busy: createVisitorBusy, run: createVisitorRun } =
  guarded(createVisitor);
const { busy: createPackageBusy, run: createPackageRun } =
  guarded(createPackage);
</script>
<template>
  <div>
    <div class="page-head">
      <h1>{{ t("tabGate") }}</h1>
      <span class="spacer" />
      <RowMenu
        :label="t('registerEntry')"
        button-class="btn primary"
        :items="[
          { label: t('newVisitor'), run: () => (modal = 'visitor') },
          { label: t('newPackage'), run: () => (modal = 'package') },
        ]"
      />
    </div>
    <div class="stack">
      <div class="panel">
        <div class="panel-pad" style="padding-bottom: 10px">
          <div class="section-title">
            <h2>{{ t("visitors") }}</h2>
            <span class="spacer" />
          </div>
        </div>
        <div v-if="visitors.length === 0" class="empty">
          <p>{{ t("emptyVisitors") }}</p>
          <p style="margin-top: 12px">
            <button
              type="button"
              class="btn primary"
              @click="modal = 'visitor'"
            >
              {{ t("newVisitor") }}
            </button>
          </p>
        </div>
        <div v-else class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{{ t("visitorName") }}</th>
                <th>{{ t("unit") }}</th>
                <th>{{ t("purpose") }}</th>
                <th>{{ t("enteredAt") }}</th>
                <th>{{ t("status") }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="visitor in visitors" :key="visitor.id">
                <td class="cell-main">
                  {{ visitor.name }}
                  <span v-if="visitor.document" class="cell-sub"
                    >· {{ visitor.document }}</span
                  >
                </td>
                <td>
                  {{
                    visitor.unitLabel
                      ? `${visitor.block ? visitor.block + " · " : ""}${visitor.unitLabel}`
                      : "—"
                  }}
                </td>
                <td>{{ visitor.purpose || "—" }}</td>
                <td>{{ dateTime(visitor.enteredAt) }}</td>
                <td>
                  <span
                    class="chip"
                    :class="visitor.exitedAt ? 'ok' : 'accent'"
                  >
                    <span class="dot" />{{
                      visitor.exitedAt
                        ? dateTime(visitor.exitedAt)
                        : t("inside")
                    }}
                  </span>
                </td>
                <td class="num">
                  <button
                    v-if="!visitor.exitedAt"
                    type="button"
                    class="btn link"
                    @click="act(`/api/visitors/${visitor.id}/exit`)"
                  >
                    {{ t("registerExit") }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <div class="panel-pad" style="padding-bottom: 10px">
          <div class="section-title">
            <h2>{{ t("packages") }}</h2>
            <span class="spacer" />
          </div>
        </div>
        <div v-if="packages.length === 0" class="empty">
          <p>{{ t("emptyPackages") }}</p>
          <p style="margin-top: 12px">
            <button
              type="button"
              class="btn primary"
              :disabled="units.length === 0"
              @click="modal = 'package'"
            >
              {{ t("newPackage") }}
            </button>
          </p>
        </div>
        <div v-else class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{{ t("packageDescription") }}</th>
                <th>{{ t("unit") }}</th>
                <th>{{ t("carrier") }}</th>
                <th>{{ t("receivedAt") }}</th>
                <th>{{ t("status") }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="pkg in packages" :key="pkg.id">
                <td class="cell-main">
                  {{ pkg.description }}
                  <span v-if="pkg.receivedBy" class="cell-sub"
                    >· {{ pkg.receivedBy }}</span
                  >
                </td>
                <td>
                  {{ pkg.block ? pkg.block + " · " : "" }}{{ pkg.unitLabel }}
                </td>
                <td>{{ pkg.carrier || "—" }}</td>
                <td>{{ dateTime(pkg.receivedAt) }}</td>
                <td>
                  <span class="chip" :class="pkg.deliveredAt ? 'ok' : 'warn'">
                    <span class="dot" />{{
                      pkg.deliveredAt ? t("delivered") : t("waiting")
                    }}
                  </span>
                </td>
                <td class="num">
                  <button
                    v-if="!pkg.deliveredAt"
                    type="button"
                    class="btn link"
                    @click="act(`/api/packages/${pkg.id}/deliver`)"
                  >
                    {{ t("deliver") }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <Modal
      v-if="modal === 'visitor'"
      :title="t('newVisitor')"
      @close="modal = ''"
    >
      <form class="form" @submit.prevent="createVisitorRun">
        <label
          >{{ t("visitorName") }}<input v-model="visitorForm.name" required
        /></label>
        <div class="form-row">
          <label
            >{{ t("document") }}<input v-model="visitorForm.document"
          /></label>
          <label>
            {{ t("unit") }}
            <Picker
              v-model="visitorForm.unitId"
              :label="t('unit')"
              :options="[{ value: '', label: '—' }, ...unitOptions()]"
            />
          </label>
        </div>
        <label>{{ t("purpose") }}<input v-model="visitorForm.purpose" /></label>
        <div class="form-actions">
          <button type="button" class="btn ghost" @click="modal = ''">
            {{ t("cancel") }}
          </button>
          <button
            type="submit"
            class="btn primary"
            :disabled="createVisitorBusy"
          >
            {{ t("save") }}
          </button>
        </div>
      </form>
    </Modal>

    <Modal
      v-if="modal === 'package'"
      :title="t('newPackage')"
      @close="modal = ''"
    >
      <form class="form" @submit.prevent="createPackageRun">
        <label
          >{{ t("packageDescription")
          }}<input v-model="packageForm.description" required
        /></label>
        <div class="form-row">
          <label>
            {{ t("unit") }}
            <Picker
              v-model="packageForm.unitId"
              :label="t('unit')"
              :options="unitOptions()"
            />
          </label>
          <label
            >{{ t("carrier") }}<input v-model="packageForm.carrier"
          /></label>
        </div>
        <label
          >{{ t("receivedBy") }}<input v-model="packageForm.receivedBy"
        /></label>
        <div class="form-actions">
          <button type="button" class="btn ghost" @click="modal = ''">
            {{ t("cancel") }}
          </button>
          <button
            type="submit"
            class="btn primary"
            :disabled="createPackageBusy"
          >
            {{ t("save") }}
          </button>
        </div>
      </form>
    </Modal>
  </div>
</template>
