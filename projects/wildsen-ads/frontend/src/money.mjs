export function units(amount) {
  if (typeof amount !== "string" && typeof amount !== "number") return 0n;
  const match = String(amount ?? "").match(/^(\d{1,12})(?:\.(\d{1,8}))?$/);
  return match ? BigInt(match[1] + (match[2] ?? "").padEnd(8, "0")) : 0n;
}

function decimal(value) {
  const digits = value.toString().padStart(9, "0");
  return digits.slice(0, -8) + ("." + digits.slice(-8)).replace(/\.?0+$/, "");
}

export function totalPrice(base, addon = "0") {
  return decimal(units(base) + units(addon));
}

export function estimate(amount, rate) {
  const divisor = units(rate);
  if (divisor <= 0n) return null;
  return decimal((units(amount) * 100000000n + divisor / 2n) / divisor);
}
