<script setup lang="ts">
import { ref } from "vue";
import { api } from "../api";
import ChargeModal from "../components/ChargeModal.vue";
import LoadState from "../components/LoadState.vue";
import Tabs from "../components/Tabs.vue";
import { t } from "../i18n";
import { chargeStatusLabel, methodLabel } from "../lib/labels";
import { maskPhone } from "../lib/masks";
import { useResource } from "../lib/resource";
import type { Charge, Me, Plan } from "../types";
import { money } from "../ui";
import CompanyModal from "./plan/CompanyModal.vue";

defineProps<{ me: Me }>();
const emit = defineEmits<{ changed: [] }>();
const current = ref<Plan | null>(null);
const plans = ref<Plan[]>([]);
const usage = ref({ condos: 0, units: 0 });
const charges = ref<Charge[]>([]);
const providers = ref({ pix: false, stripe: false, mercadopago: false });
const chargingPlan = ref<Plan | null>(null);
const editingCompany = ref(false);
const view = ref("plan");

const { loading, ready, error, reload } = useResource(
  () =>
    api<{
      current: Plan;
      plans: Plan[];
      usage: typeof usage.value;
      charges: Charge[];
      providers: typeof providers.value;
    }>("/api/plan"),
  (data) => {
    current.value = data.current;
    plans.value = data.plans;
    usage.value = data.usage;
    charges.value = data.charges;
    providers.value = data.providers;
  },
);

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
</script>
<template>
  <div>
    <div class="page-head">
      <h1>{{ t("tabPlan") }}</h1>
      <span class="spacer" />
      <button
        v-if="view === 'company'"
        type="button"
        class="btn primary"
        @click="editingCompany = true"
      >
        {{ t("editCompany") }}
      </button>
    </div>
    <Tabs
      v-model="view"
      :label="t('tabPlan')"
      :items="[
        { value: 'plan', label: t('tabPlan') },
        { value: 'company', label: t('myCompany') },
      ]"
    />
    <LoadState
      v-if="view === 'plan'"
      :ready="ready"
      :loading="loading"
      :error="error"
      @retry="reload"
    >
      <div class="stack">
        <div>
          <p v-if="current" class="hint plan-usage">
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
                {{ plan.maxCondos }} {{ t("condosLimit") }} ·
                {{ plan.maxUnits }}
                {{ t("unitsLimit") }}
              </p>
              <p class="plan-action">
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
          <p class="hint plan-providers">
            Pix: {{ providers.pix ? "ok" : t("providersOff") }} · Stripe:
            {{ providers.stripe ? "ok" : t("providersOff") }} · Mercado Pago:
            {{ providers.mercadopago ? "ok" : t("providersOff") }}
          </p>
        </div>

        <div v-if="charges.length" class="panel panel-pad history">
          <h2>{{ t("chargesHistory") }}</h2>
          <p v-for="charge in charges" :key="charge.id">
            <strong>{{ money(charge.amountCents) }}</strong>
            <span class="hint">
              · {{ methodLabel(charge.provider) }} · {{ charge.installments }}x
              ·
              {{ chargeStatusLabel(charge.status) }}
            </span>
          </p>
        </div>
      </div>
    </LoadState>

    <div v-else class="panel panel-pad">
      <div class="row">
        <span class="thumb">
          <img
            v-if="me.company.logo"
            :src="me.company.logo"
            :alt="me.company.name"
          />
        </span>
        <h2>{{ me.company.name }}</h2>
      </div>
      <dl class="kv report-kv">
        <dt>{{ t("document") }}</dt>
        <dd>{{ me.company.document || "—" }}</dd>
        <dt>{{ t("phone") }}</dt>
        <dd>{{ maskPhone(me.company.phone) || "—" }}</dd>
        <dt>{{ t("address") }}</dt>
        <dd>{{ me.company.address || "—" }}</dd>
      </dl>
    </div>

    <CompanyModal
      v-if="editingCompany"
      :company="me.company"
      @close="editingCompany = false"
      @saved="emit('changed')"
    />
    <ChargeModal
      v-if="chargingPlan"
      :title="t('planChargeTitle')"
      :max-cents="chargingPlan.priceCents"
      :create="createPlanCharge"
      @close="chargingPlan = null"
      @done="reload"
    />
  </div>
</template>
