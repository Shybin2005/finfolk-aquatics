export const defaults = {
  pins: "",
  contact: "",
  delivery: "Delivery is subject to stock and shop confirmation.",
  guarantee:
    "Contact the shop to confirm live-arrival coverage before ordering.",
  privacy:
    "We store account details, delivery information, purchase history and payment references to process orders and provide support. Contact the shop for account or data requests.",
  terms:
    "Orders are subject to acceptance. Check the items, quantities, total and delivery address before paying.",
};
export type Config = typeof defaults;
export const emptyCare = {
  tank: "",
  temperature: "",
  compatibility: "",
  care: "",
  size: "",
  age: "",
  beginner: false,
};
export const indiaDate = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export function serviceable(config: Config, pin: string) {
  return /^[1-9]\d{5}$/.test(pin) && config.pins.split(/[\s,]+/).includes(pin);
}
export function priceOrder(subtotal: number, percent = 0) {
  const discount = Math.round((subtotal * percent) / 100);
  const merchandise = subtotal - discount;
  const fee = merchandise >= 3000 ? 0 : 200;
  return { discount, fee, total: merchandise + fee };
}
export const deliveryText =
  "Free delivery on items totalling ₹3,000 or more after discounts. Otherwise delivery is ₹200.";
export const returnsText =
  "No returns. For a delivery issue, contact the shop with your order reference.";
