import { units } from "./frontend/src/money.mjs";

export const demoSeller = {
  id: "demo",
  name: "Тестовый продавец",
  note: "Тестовые тарифы для локальной проверки.",
  channels: [{
    id: "demo-channel", name: "Тестовый канал",
    tariffs: [{ id: "24h", name: "24 часа", prices: { USDT: "10", RUB: "500", UAH: "420" } }],
    addons: [
      { id: "extra", name: "Закрепление или напоминание", prices: { RUB: "150" }, legacy: true },
      { id: "pin", name: "Закрепление", prices: { RUB: "150" } },
      { id: "reminder", name: "Напоминание", prices: { RUB: "150" } },
    ],
  }],
};

export const currencies = ["USDT", "RUB", "UAH"];
export const isId = value => typeof value === "string" && /^[a-z0-9-]{1,48}$/.test(value);
const invite = value => typeof value === "string" && /^\+[A-Za-z0-9_-]{8,64}$/.test(value);
const handle = value => typeof value === "string" && /^[A-Za-z0-9_]{5,32}$/.test(value);
const validPrices = (prices, allowFree = false) => Object.entries(prices ?? {}).every(([currency, amount]) =>
  currencies.includes(currency) && typeof amount === "string" && (units(amount) > 0n || (allowFree && amount === "0")) &&
  (currency === "USDT" || /^(\d+)(\.\d{1,2})?$/.test(amount)));

function distinct(items, validate) {
  return Array.isArray(items) && new Set(items.map(item => item?.id)).size === items.length &&
    items.every(item => isId(item?.id) && typeof item.name === "string" && item.name.trim() && validate(item));
}

export function getSellers(config, local) {
  if (!distinct(config.sellers, seller => handle(seller.telegram) &&
      Array.isArray(seller.aliases ?? []) && (seller.aliases ?? []).every(isId) &&
      distinct(seller.channels, channel => (channel.invite ? !channel.telegram && invite(channel.invite) : handle(channel.telegram)) &&
        (!channel.category || seller.categories?.includes(channel.category)) && (!channel.avatar || isId(channel.avatar)) &&
        distinct(channel.tariffs, tariff => validPrices(tariff.prices, seller.id === "wildsen") && validPrices(tariff.from)) &&
        distinct(channel.addons ?? [], addon => validPrices(addon.prices, true))) &&
      distinct(seller.rateCard ?? [], tariff => validPrices(tariff.prices)))) {
    throw new Error("Проверьте продавцов, каналы и цены в config.json.");
  }
  const slugs = [demoSeller.id, ...config.sellers.flatMap(seller => [seller.id, ...(seller.aliases ?? [])])];
  if (slugs.length !== new Set(slugs).size) throw new Error("Идентификаторы витрин должны быть уникальными.");
  return local ? [...config.sellers, demoSeller] : config.sellers;
}

const publicTariff = ({ id, name, prices, from }) => ({ id, name, prices: prices ?? {}, ...(from ? { from } : {}) });
export function publicSeller(seller, botUsername, appName, summarizeViews) {
  const { id, name, telegram, note, categories } = seller;
  const app = appName ? "/" + appName : "";
  return {
    id, name, telegram, note, categories,
    startapp: "https://t.me/" + botUsername + app + "?startapp=" + id,
    channels: seller.channels.map(channel => ({
      id: channel.id, name: channel.name, telegram: channel.telegram, category: channel.category, bulk: channel.bulk, note: channel.note,
      url: channel.telegram || channel.invite ? "https://t.me/" + (channel.telegram ?? channel.invite) : null,
      avatar: channel.avatar ? "/avatars/" + channel.avatar + ".jpg" : null,
      views: summarizeViews(channel.telegram),
      tariffs: channel.tariffs.map(publicTariff), addons: (channel.addons ?? []).filter(addon => !addon.legacy).map(publicTariff),
    })),
    rateCard: (seller.rateCard ?? []).map(tariff => ({ ...publicTariff(tariff), addon: tariff.addon === true })),
  };
}
