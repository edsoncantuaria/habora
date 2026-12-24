import { t } from "../i18n";

const METHODS: Record<string, string> = {
  "pix-manual": "methodPixManual",
  transfer: "methodTransfer",
  cash: "methodCash",
  card: "methodCard",
  pix: "Pix",
  stripe: "Stripe",
  mercadopago: "Mercado Pago",
};
/** Nome legível do meio de pagamento gravado no banco. */
export const methodLabel = (value: string): string =>
  METHODS[value] ? t(METHODS[value]) : value;

export const chargeStatusLabel = (value: string): string =>
  value === "paid" ? t("paid") : value === "pending" ? t("pending") : value;
