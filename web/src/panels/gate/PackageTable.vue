<script setup lang="ts">
import { t } from "../../i18n";
import { unitName } from "../../lib/units";
import { dateTime } from "../../ui";
import type { Pkg } from "./types";

defineProps<{ rows: Pkg[]; busy: boolean }>();
const emit = defineEmits<{ deliver: [Pkg] }>();
</script>
<template>
  <div class="table-wrap">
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
        <tr v-for="pkg in rows" :key="pkg.id">
          <td class="cell-main">
            {{ pkg.description }}
            <span v-if="pkg.receivedBy" class="cell-sub"
              >· {{ pkg.receivedBy }}</span
            >
          </td>
          <td>
            {{
              pkg.unitLabel
                ? unitName({ block: pkg.block, label: pkg.unitLabel })
                : "—"
            }}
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
              :disabled="busy"
              @click="emit('deliver', pkg)"
            >
              {{ t("deliver") }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
