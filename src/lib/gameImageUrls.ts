import desertTile from "@/assets/tile-desert.webp";
import { ICON_V2, PLAGUE_ICON } from "@/game/iconArt";

export const GAME_IMAGE_URLS: string[] = [desertTile, ...Object.values(ICON_V2), ...(Object.values(PLAGUE_ICON) as string[])];
