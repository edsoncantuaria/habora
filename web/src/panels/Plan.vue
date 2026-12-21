<script setup lang="ts">
import { guarded } from "../guard";
import { onMounted, ref } from "vue";
import { api } from "../api";
import ChargeModal from "../components/ChargeModal.vue";
import PhotoField from "../components/PhotoField.vue";
import { t } from "../i18n";
import type { Charge, Me, Plan } from "../types";
import { fail, money } from "../ui";

const props = defineProps<{ me: Me }>();
const emit = defineEmits<{ changed: [] }>();
const current = ref<Plan | null>(null);
const plans = ref<Plan[]>([]);
const usage = ref({ condos: 0, units: 0 });
const charges = ref<Charge[]>([]);
const providers = ref({ pix: false, stripe: false, mercadopago: false });
const chargingPlan = ref<Plan | null>(null);
const companyForm = ref({
  name: props.me.company.name,
  logo: props.me.company.logo,
  document: props.me.company.document,
  phone: props.me.company.phone,
  address: props.me.company.address,
});

async function load() {
  try {
    const data = await api<{
      current: Plan;
      plans: Plan[];
      usage: typeof usage.value;
      charges: Charge[];
      providers: typeof providers.value;
    }>("/api/plan");
    current.value = data.current;
    plans.value = data.plans;
    usage.value = data.usage;
    charges.value = data.charges;
    providers.value = data.providers;
  } catch (err) {
    fail(err);
  }
}
onMounted(load);

async function createPlanCharge(input: {
  provider: string;
  amountCents: number;
  installments: number;
}): Promise<Charge> {
  const data = await api<{ charge: Charge }>("/api/plan/charge", {
    method: "POST",
    body: { planId: chargingPlan.value?.id, ...input },
  });
  return data.charge;
}
async function saveCompany() {
  try {
    await api("/api/company", { method: "PUT", body: companyForm.value });
    emit("changed");
  } catch (err) {
    fail(err);
  }
}
const { busy: saveCompanyBusy, run: saveCompanyRun } = guarded(saveCompany);
</script>
<template>
  <div class="stack">
    <div>
      <div class="page-head">
        <h1>{{ t("tabPlan") }}</h1>
      </div>
      <p v-if="current" class="hint" style="margin-bottom: 14px">
        {{ t("currentPlan") }}: <strong>{{ current.name }}</strong> ·
        {{ t("usage") }}: {{ usage.condos }} {{ t("of") }}
        {{ current.maxCondos }} {{ t("condosLimit") }}, {{ usage.units }}
        {{ t("of") }} {{ current.maxUnits }}
        {{ t("unitsLimit") }}
      </p>
      <div class="plans-grid">
        <div
          v-for="plan in plans"
          :key="plan.id"
          class="plan-card"
          :class="{ current: current?.id === plan.id }"
        >
          <h3>{{ plan.name }}</h3>
          <p class="plan-price">
            {{ money(plan.priceCents) }}<span>{{ t("perMonth") }}</span>
          </p>
          <p class="hint">
            {{ plan.maxCondos }} {{ t("condosLimit") }} · {{ plan.maxUnits }}
            {{ t("unitsLimit") }}
          </p>
          <p style="margin-top: 14px">
            <button
              type="button"
              class="btn primary"
              @click="chargingPlan = plan"
            >
              {{ t("subscribe") }}
            </button>
          </p>
        </div>
      </div>
      <p class="hint" style="margin-top: 10px">
        Pix: {{ providers.pix ? "ok" : t("providersOff") }} · Stripe:
        {{ providers.stripe ? "ok" : t("providersOff") }} · Mercado Pago:
        {{ providers.mercadopago ? "ok" : t("providersOff") }}
      </p>
    </div>

    <div v-if="charges.length" class="panel panel-pad">
      <h2>{{ t("chargesHistory") }}</h2>
      <p v-for="charge in charges" :key="charge.id" style="margin-top: 8px">
        <strong>{{ money(charge.amountCents) }}</strong>
        <span class="hint">
          · {{ charge.provider }} · {{ charge.installments }}x ·
          {{ charge.status }}
        </span>
      </p>
    </div>

    <div class="panel panel-pad">
      <h2>{{ t("myCompany") }}</h2>
      <form
        class="form"
        style="margin-top: 14px; max-width: 560px"
        @submit.prevent="saveCompanyRun"
      >
        <label>
          {{ t("logo") }}
          <PhotoField v-model="companyForm.logo" :name="companyForm.name" />
        </label>
        <label
          >{{ t("companyName") }}<input v-model="companyForm.name" required
        /></label>
        <div class="form-row">
          <label
            >{{ t("document") }}<input v-model="companyForm.document"
          /></label>
          <label>{{ t("phone") }}<input v-model="companyForm.phone" /></label>
        </div>
        <label>{{ t("address") }}<input v-model="companyForm.address" /></label>
        <div class="form-actions">
          <button type="submit" class="btn primary" :disabled="saveCompanyBusy">
            {{ t("saveCompany") }}
          </button>
        </div>
      </form>
    </div>

    <ChargeModal
      v-if="chargingPlan"
      :title="t('planChargeTitle')"
      :max-cents="chargingPlan.priceCents"
      :create="createPlanCharge"
      @close="chargingPlan = null"
      @done="load"
    />
  </div>
</template>
