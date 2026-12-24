<script setup lang="ts">
import { t } from "../../i18n";
import { unitName } from "../../lib/units";
import { dateTime } from "../../ui";
import type { Visitor } from "./types";

defineProps<{ rows: Visitor[]; busy: boolean }>();
const emit = defineEmits<{ exit: [Visitor] }>();
</script>
<template>
  <div class="table-wrap">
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
        <tr v-for="visitor in rows" :key="visitor.id">
          <td class="cell-main">
            {{ visitor.name }}
            <span v-if="visitor.document" class="cell-sub"
              >· {{ visitor.document }}</span
            >
          </td>
          <td>
            {{
              visitor.unitLabel
                ? unitName({ block: visitor.block, label: visitor.unitLabel })
                : "—"
            }}
          </td>
          <td>{{ visitor.purpose || "—" }}</td>
          <td>{{ dateTime(visitor.enteredAt) }}</td>
          <td>
            <span class="chip" :class="visitor.exitedAt ? 'ok' : 'accent'">
              <span class="dot" />{{
                visitor.exitedAt ? dateTime(visitor.exitedAt) : t("inside")
              }}
            </span>
          </td>
          <td class="num">
            <button
              v-if="!visitor.exitedAt"
              type="button"
              class="btn link"
              :disabled="busy"
              @click="emit('exit', visitor)"
            >
              {{ t("registerExit") }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
