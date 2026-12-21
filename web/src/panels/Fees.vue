<script setup lang="ts">
import { guarded } from "../guard";
import { computed, onMounted, ref, watch } from "vue";
import { api } from "../api";
import ChargeModal from "../components/ChargeModal.vue";
import Modal from "../components/Modal.vue";
import Picker from "../components/Picker.vue";
import ReceiptModal from "../components/ReceiptModal.vue";
import RowMenu from "../components/RowMenu.vue";
import { t } from "../i18n";
import type { Charge, Fee } from "../types";
import {
  competenceToBr,
  competenceToIso,
  currentCompetenceBr,
  fail,
  isoToBr,
  money,
  moneyInput,
  parseMoney,
  toast,
} from "../ui";

const props = defineProps<{ condoId: string }>();
const fees = ref<Fee[]>([]);
const summary = ref({
  openCents: 0,
  overdueCents: 0,
  overdueCount: 0,
  paidCents: 0,
});
const delinquency = ref<
  {
    unitLabel: string;
    block: string;
    fees: number;
    totalCents: number;
    oldestDue: string;
  }[]
>([]);
const competence = ref(currentCompetenceBr());
const statusFilter = ref("all");
const receiptId = ref("");
const modal = ref<"" | "generate" | "charge" | "pay" | "history" | "cancel">(
  "",
);
const activeFee = ref<Fee | null>(null);
const budget = ref("");
const payAmount = ref("");
const payMethod = ref("pix-manual");
const history = ref<{
  charges: Charge[];
  payments: {
    id: string;
    amountCents: number;
    method: string;
    paidAt: string;
  }[];
}>({
  charges: [],
  payments: [],
});

const filtered = computed(() =>
  fees.value.filter((fee) => {
    if (statusFilter.value === "all") return true;
    if (statusFilter.value === "overdue") return fee.overdue;
    return fee.status === statusFilter.value;
  }),
);

async function load() {
  if (!props.condoId) return;
  try {
    const data = await api<{ fees: Fee[]; summary: typeof summary.value }>(
      `/api/condos/${props.condoId}/fees?competence=${competenceToIso(competence.value)}`,
    );
    fees.value = data.fees;
    summary.value = data.summary;
    const del = await api<{ units: typeof delinquency.value }>(
      `/api/condos/${props.condoId}/delinquency`,
    );
    delinquency.value = del.units;
  } catch (err) {
    fail(err);
  }
}
watch(() => props.condoId, load);
onMounted(load);

async function generate() {
  try {
    const data = await api<{ created: number; skipped: number }>(
      `/api/condos/${props.condoId}/fees/generate`,
      {
        method: "POST",
        body: {
          competence: competenceToIso(competence.value),
          totalCents: parseMoney(budget.value),
        },
      },
    );
    toast(`${data.created} · ${data.skipped}`, "ok", {
      label: t("seeOpenFees"),
      run: () => (statusFilter.value = "open"),
    });
    modal.value = "";
    await load();
  } catch (err) {
    fail(err);
  }
}
async function createFeeCharge(input: {
  provider: string;
  amountCents: number;
  installments: number;
}): Promise<Charge> {
  const data = await api<{ charge: Charge }>(
    `/api/fees/${activeFee.value?.id}/charge`,
    { method: "POST", body: input },
  );
  return data.charge;
}
async function registerPayment() {
  if (!activeFee.value) return;
  try {
    await api(`/api/fees/${activeFee.value.id}/payments`, {
      method: "POST",
      body: {
        amountCents: parseMoney(payAmount.value),
        method: payMethod.value,
      },
    });
    modal.value = "";
    await load();
  } catch (err) {
    fail(err);
  }
}
function askCancelFee(fee: Fee) {
  activeFee.value = fee;
  modal.value = "cancel";
}
async function doCancelFee() {
  if (!activeFee.value) return;
  try {
    await api(`/api/fees/${activeFee.value.id}/cancel`, { method: "POST" });
    modal.value = "";
    await load();
  } catch (err) {
    fail(err);
  }
}
async function openHistory(fee: Fee) {
  activeFee.value = fee;
  try {
    history.value = await api(`/api/fees/${fee.id}/charges`);
    modal.value = "history";
  } catch (err) {
    fail(err);
  }
}
function feeStatus(fee: Fee): { label: string; cls: string } {
  if (fee.status === "paid") return { label: t("paid"), cls: "ok" };
  if (fee.status === "cancelled") return { label: t("cancel"), cls: "" };
  if (fee.overdue) return { label: t("overdue"), cls: "error" };
  return { label: t("open"), cls: "warn" };
}
const { busy: generateBusy, run: generateRun } = guarded(generate);
const { busy: registerPaymentBusy, run: registerPaymentRun } =
  guarded(registerPayment);
</script>
<template>
  <div>
    <div class="page-head">
      <h1>{{ t("tabFees") }}</h1>
      <span class="spacer" />
      <button type="button" class="btn primary" @click="modal = 'generate'">
        {{ t("generateFees") }}
      </button>
    </div>
    <div class="toolbar">
      <label style="flex-direction: row; align-items: center; gap: 8px">
        {{ t("competence") }}
        <input v-model="competence" style="width: 110px" @change="load" />
      </label>
      <div style="width: 180px">
        <Picker
          v-model="statusFilter"
          :label="t('status')"
          :options="[
            { value: 'all', label: t('allStatuses') },
            { value: 'open', label: t('open') },
            { value: 'overdue', label: t('overdue') },
            { value: 'paid', label: t('paid') },
          ]"
        />
      </div>
    </div>

    <div class="panel" style="margin-bottom: 16px">
      <div class="summary-strip">
        <button
          v-if="summary.overdueCount > 0"
          type="button"
          class="exception-chip"
          @click="statusFilter = 'overdue'"
        >
          <span class="dot error" />{{ t("summaryOverdue") }} ·
          {{ summary.overdueCount }} · {{ money(summary.overdueCents) }}
        </button>
        <p v-else class="hint">
          {{ t("summaryOverdue") }}: {{ money(summary.overdueCents) }}
        </p>
        <p class="hint summary-line">
          {{ t("summaryOpen") }} {{ money(summary.openCents) }} ·
          {{ t("summaryPaid") }} {{ money(summary.paidCents) }}
        </p>
      </div>
    </div>

    <div class="panel table-wrap" style="margin-bottom: 16px">
      <table>
        <thead>
          <tr>
            <th>{{ t("unit") }}</th>
            <th>{{ t("dueDate") }}</th>
            <th class="num">{{ t("fee") }}</th>
            <th class="num">{{ t("total") }}</th>
            <th class="num">{{ t("remaining") }}</th>
            <th>{{ t("status") }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="fee in filtered" :key="fee.id">
            <td class="cell-main">
              {{ fee.block ? fee.block + " · " : "" }}{{ fee.unitLabel }}
              <span class="cell-sub">{{ competenceToBr(fee.competence) }}</span>
            </td>
            <td>
              {{ isoToBr(fee.dueDate) }}
              <span
                v-if="fee.daysLate > 0 && fee.status === 'open'"
                class="cell-sub"
              >
                · {{ fee.daysLate }} {{ t("daysLate").toLowerCase() }}
              </span>
            </td>
            <td class="num">{{ money(fee.amountCents) }}</td>
            <td class="num">{{ money(fee.totalCents) }}</td>
            <td class="num">{{ money(fee.remainingCents) }}</td>
            <td>
              <span class="chip" :class="feeStatus(fee).cls">
                <span class="dot" />{{ feeStatus(fee).label }}
              </span>
            </td>
            <td class="num">
              <template v-if="fee.status === 'open'">
                <button
                  type="button"
                  class="btn link"
                  @click="
                    activeFee = fee;
                    modal = 'charge';
                  "
                >
                  {{ t("charge") }}
                </button>
                <RowMenu
                  :items="[
                    {
                      label: t('registerPayment'),
                      run: () => {
                        activeFee = fee;
                        payAmount = moneyInput(fee.remainingCents);
                        modal = 'pay';
                      },
                    },
                    {
                      label: t('chargesHistory'),
                      run: () => openHistory(fee),
                    },
                    {
                      label: t('cancelFee'),
                      danger: true,
                      run: () => askCancelFee(fee),
                    },
                  ]"
                />
              </template>
              <button
                v-else
                type="button"
                class="btn link"
                @click="openHistory(fee)"
              >
                {{ t("chargesHistory") }}
              </button>
            </td>
          </tr>
          <tr v-if="filtered.length === 0">
            <td colspan="7" class="empty">
              <button
                type="button"
                class="btn primary"
                @click="modal = 'generate'"
              >
                {{ t("generateFees") }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="panel">
      <div class="panel-pad" style="padding-bottom: 10px">
        <h2>{{ t("delinquency") }}</h2>
      </div>
      <div v-if="delinquency.length === 0" class="empty">
        {{ t("delinquencyEmpty") }}
      </div>
      <div v-else class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{{ t("unit") }}</th>
              <th class="num">{{ t("feesCount") }}</th>
              <th>{{ t("oldestDue") }}</th>
              <th class="num">{{ t("total") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in delinquency" :key="row.block + row.unitLabel">
              <td class="cell-main">
                {{ row.block ? row.block + " · " : "" }}{{ row.unitLabel }}
              </td>
              <td class="num">{{ row.fees }}</td>
              <td>{{ isoToBr(row.oldestDue) }}</td>
              <td class="num">{{ money(row.totalCents) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <Modal
      v-if="modal === 'generate'"
      :title="t('generateFees')"
      @close="modal = ''"
    >
      <form class="form" @submit.prevent="generateRun">
        <label
          >{{ t("competence") }}<input v-model="competence" required
        /></label>
        <label
          >{{ t("monthBudget")
          }}<input v-model="budget" inputmode="decimal" required
        /></label>
        <div class="form-actions">
          <button type="button" class="btn ghost" @click="modal = ''">
            {{ t("cancel") }}
          </button>
          <button type="submit" class="btn primary" :disabled="generateBusy">
            {{ t("generate") }}
          </button>
        </div>
      </form>
    </Modal>

    <Modal
      v-if="modal === 'cancel' && activeFee"
      :title="t('cancelFee')"
      @close="modal = ''"
    >
      <p>{{ t("confirmCancelFee") }}</p>
      <div class="form-actions" style="margin-top: 16px">
        <button type="button" class="btn ghost" @click="modal = ''">
          {{ t("cancel") }}
        </button>
        <button type="button" class="btn primary" @click="doCancelFee">
          {{ t("cancelFee") }}
        </button>
      </div>
    </Modal>

    <ChargeModal
      v-if="modal === 'charge' && activeFee"
      :title="t('chargeTitle')"
      :max-cents="activeFee.remainingCents"
      :create="createFeeCharge"
      @close="modal = ''"
      @done="load"
    />

    <Modal
      v-if="modal === 'pay' && activeFee"
      :title="t('registerPayment')"
      @close="modal = ''"
    >
      <form class="form" @submit.prevent="registerPaymentRun">
        <label
          >{{ t("amountNow")
          }}<input v-model="payAmount" inputmode="decimal" required
        /></label>
        <label>
          {{ t("paymentMethod") }}
          <Picker
            v-model="payMethod"
            :label="t('paymentMethod')"
            :options="[
              { value: 'pix-manual', label: t('methodPixManual') },
              { value: 'transfer', label: t('methodTransfer') },
              { value: 'cash', label: t('methodCash') },
              { value: 'card', label: t('methodCard') },
            ]"
          />
        </label>
        <div class="form-actions">
          <button type="button" class="btn ghost" @click="modal = ''">
            {{ t("cancel") }}
          </button>
          <button
            type="submit"
            class="btn primary"
            :disabled="registerPaymentBusy"
          >
            {{ t("confirmPayment") }}
          </button>
        </div>
      </form>
    </Modal>

    <Modal
      v-if="modal === 'history'"
      :title="t('chargesHistory')"
      @close="modal = ''"
    >
      <div class="stack" style="gap: 8px">
        <p v-for="charge in history.charges" :key="charge.id">
          <strong>{{ money(charge.amountCents) }}</strong>
          <span class="hint">
            · {{ charge.provider }} · {{ charge.installments }}x ·
            {{ charge.status }}
          </span>
        </p>
        <p v-for="payment in history.payments" :key="payment.id" class="row">
          <strong>{{ money(payment.amountCents) }}</strong>
          <span class="hint"
            >· {{ payment.method }} · {{ isoToBr(payment.paidAt) }}</span
          >
          <button
            type="button"
            class="btn link"
            @click="receiptId = payment.id"
          >
            {{ t("receipt") }}
          </button>
        </p>
        <p
          v-if="history.charges.length === 0 && history.payments.length === 0"
          class="hint"
        >
          {{ t("emptyLedger") }}
        </p>
      </div>
    </Modal>

    <ReceiptModal
      v-if="receiptId"
      :payment-id="receiptId"
      @close="receiptId = ''"
    />
  </div>
</template>
