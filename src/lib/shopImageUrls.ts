import { MOSES_PORTRAIT, PORTRAIT_URLS } from "@/components/ChampionArt";
import { SHOP_ICON_URLS } from "@/components/ShopItemIcon";
import equipment from "@/game/equipmentManifest";
import shopBackground from "@/assets/shop-background.webp";

/** Background first, then portraits (the biggest), then the item icons. */
export const SHOP_IMAGE_URLS: string[] = [shopBackground, MOSES_PORTRAIT, ...PORTRAIT_URLS, ...SHOP_ICON_URLS, ...Object.values(equipment)];
