// Örnek dükkânların menüleri; fiyatlar yerel para birimiyle. Demo verisidir.
import type { Dish } from "../shared/askida.ts";

export const MENUS: Record<string, Dish[]> = {
  "askida-firin": [
    { name: "Simit ve çay", price: 60 },
    { name: "Peynirli börek", price: 120 },
    { name: "Kahvaltı tabağı", price: 200 },
  ],
  "askida-lokanta": [
    { name: "Mercimek çorbası, ekmek", price: 90 },
    { name: "Kuru fasulye, pilav", price: 180 },
    { name: "Tavuk sote, salata", price: 220 },
  ],
  "askida-cafe": [
    { name: "Café con leche", price: 2500 },
    { name: "Completo italiano", price: 3500 },
    { name: "Sándwich de palta", price: 4900 },
  ],
  "askida-picada": [
    { name: "Empanada de pino", price: 2500 },
    { name: "Cazuela", price: 5500 },
    { name: "Menú del día", price: 6900 },
  ],
};
