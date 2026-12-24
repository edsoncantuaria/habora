<script setup lang="ts">
import { ref } from "vue";
import { api } from "../../api";
import LoadState from "../../components/LoadState.vue";
import Modal from "../../components/Modal.vue";
import { t } from "../../i18n";
import { maskPhone, telHref } from "../../lib/masks";
import { useResource } from "../../lib/resource";
import { unitName } from "../../lib/units";
import type { Fee, Resident, Unit } from "../../types";
import { competenceToBr, dateTime, money } from "../../ui";

interface Row {
  id: string;
  unitId?: string | null;
  unitLabel: string | null;
  block: string | null;
  title?: string;
  description?: string;
  createdAt?: string;
  receivedAt?: string;
}
/** Histórico de uma unidade: quem mora, taxas, ocorrências e encomendas. */
const props = defineProps<{
  condoId: string;
  unit: Unit;
  residents: Resident[];
}>();
const emit = defineEmits<{ close: [] }>();
const fees = ref<Fee[]>([]);
const tickets = ref<Row[]>([]);
const packages = ref<Row[]>([]);
const base = `/api/condos/${props.condoId}`;

const { loading, ready, error, reload } = useResource(
  () =>
    Promise.all([
      api<{ fees: Fee[] }>(`${base}/fees`),
      api<{ tickets: Row[] }>(`${base}/tickets`),
      api<{ packages: Row[] }>(`${base}/gate`),
    ]),
  ([f, tk, g]) => {
    const mine = (row: Row) => row.unitId === props.unit.id;
    fees.value = f.fees.filter((fee) => fee.unitId === props.unit.id);
    tickets.value = tk.tickets.filter(mine);
    packages.value = g.packages.filter(mine);
  },
);
const feeLabel = (fee: Fee) =>
  fee.status === "paid"
    ? t("paid")
    : fee.status === "cancelled"
      ? t("cancelled")
      : fee.overdue
        ? t("overdue")
        : t("open");
</script>
<template>
  <Modal :title="`${t('unit')} ${unitName(unit)}`" @close="emit('close')">
    <LoadState :ready="ready" :loading="loading" :error="error" @retry="reload">
      <div class="stack sheet">
        <section>
          <h3>{{ t("residents") }}</h3>
          <p
            v-for="r in residents.filter((x) => x.unitId === unit.id)"
            :key="r.id"
          >
            {{ r.name }} · {{ t(r.role) }}
            <a v-if="r.phone" :href="telHref(r.phone)"
              >· {{ maskPhone(r.phone) }}</a
            >
          </p>
          <p v-if="!residents.some((x) => x.unitId === unit.id)" class="hint">
            {{ t("emptyResidents") }}
          </p>
        </section>
        <section>
          <h3>{{ t("tabFees") }}</h3>
          <p v-for="fee in fees" :key="fee.id">
            {{ competenceToBr(fee.competence) }} ·
            {{ money(fee.amountCents) }} · {{ feeLabel(fee) }}
          </p>
          <p v-if="!fees.length" class="hint">{{ t("noRecords") }}</p>
        </section>
        <section>
          <h3>{{ t("tabTickets") }}</h3>
          <p v-for="row in tickets" :key="row.id">
            {{ row.title }} · {{ dateTime(row.createdAt ?? "") }}
          </p>
          <p v-if="!tickets.length" class="hint">{{ t("noRecords") }}</p>
        </section>
        <section>
          <h3>{{ t("packages") }}</h3>
          <p v-for="row in packages" :key="row.id">
            {{ row.description }} · {{ dateTime(row.receivedAt ?? "") }}
          </p>
          <p v-if="!packages.length" class="hint">{{ t("noRecords") }}</p>
        </section>
      </div>
    </LoadState>
  </Modal>
</template>
