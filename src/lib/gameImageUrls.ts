import desertTile from "@/assets/tile-desert.webp";
import dialogueMoses from "@/assets/dialogue-moses.webp";
import dialogueRamses from "@/assets/dialogue-ramses.webp";
import { ICON_V2, PLAGUE_ICON } from "@/game/iconArt";

export const GAME_IMAGE_URLS: string[] = [desertTile, dialogueMoses, dialogueRamses, ...Object.values(ICON_V2), ...(Object.values(PLAGUE_ICON) as string[])];
