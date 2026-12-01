export type HeroCatalogItem = { name:string; generation:number; troop:"infantry"|"cavalry"|"archers"; rarity:"Mythic"|"Epic"|"Rare" };
export const HEROES:HeroCatalogItem[] = [
{name:"Amadeus",generation:1,troop:"infantry",rarity:"Mythic"},{name:"Helga",generation:1,troop:"infantry",rarity:"Mythic"},{name:"Jabel",generation:1,troop:"cavalry",rarity:"Mythic"},{name:"Saul",generation:1,troop:"archers",rarity:"Mythic"},
{name:"Howard",generation:1,troop:"infantry",rarity:"Epic"},{name:"Gordon",generation:1,troop:"cavalry",rarity:"Epic"},{name:"Chenko",generation:1,troop:"cavalry",rarity:"Epic"},{name:"Fahd",generation:1,troop:"cavalry",rarity:"Epic"},{name:"Quinn",generation:1,troop:"archers",rarity:"Epic"},{name:"Diana",generation:1,troop:"archers",rarity:"Epic"},{name:"Amane",generation:1,troop:"archers",rarity:"Epic"},{name:"Yeonwoo",generation:1,troop:"archers",rarity:"Epic"},
{name:"Forrest",generation:1,troop:"infantry",rarity:"Rare"},{name:"Seth",generation:1,troop:"infantry",rarity:"Rare"},{name:"Edwin",generation:1,troop:"cavalry",rarity:"Rare"},{name:"Olive",generation:1,troop:"archers",rarity:"Rare"},
{name:"Zoe",generation:2,troop:"infantry",rarity:"Mythic"},{name:"Hilde",generation:2,troop:"cavalry",rarity:"Mythic"},{name:"Marlin",generation:2,troop:"archers",rarity:"Mythic"},
{name:"Eric",generation:3,troop:"infantry",rarity:"Mythic"},{name:"Petra",generation:3,troop:"cavalry",rarity:"Mythic"},{name:"Jaeger",generation:3,troop:"archers",rarity:"Mythic"},
{name:"Alcar",generation:4,troop:"infantry",rarity:"Mythic"},{name:"Margot",generation:4,troop:"cavalry",rarity:"Mythic"},{name:"Rosa",generation:4,troop:"archers",rarity:"Mythic"},
{name:"Long Fei",generation:5,troop:"infantry",rarity:"Mythic"},{name:"Thrud",generation:5,troop:"cavalry",rarity:"Mythic"},{name:"Vivian",generation:5,troop:"archers",rarity:"Mythic"},
{name:"Triton",generation:6,troop:"infantry",rarity:"Mythic"},{name:"Sophia",generation:6,troop:"cavalry",rarity:"Mythic"},{name:"Yang",generation:6,troop:"archers",rarity:"Mythic"},
{name:"Charles",generation:7,troop:"infantry",rarity:"Mythic"},{name:"Ava",generation:7,troop:"cavalry",rarity:"Mythic"},{name:"Wee & Woo",generation:7,troop:"archers",rarity:"Mythic"},
{name:"Diego",generation:8,troop:"infantry",rarity:"Mythic"},{name:"Liz",generation:8,troop:"cavalry",rarity:"Mythic"},{name:"Luna",generation:8,troop:"archers",rarity:"Mythic"},
];
export type PetCatalogItem={name:string;generation:number;maxLevel:number;skill:string};
export const PETS:PetCatalogItem[]=[
{name:"Gray Wolf",generation:1,maxLevel:50,skill:"Construction Aide — Construction Speed +15% for 5 minutes"},
{name:"Lynx",generation:1,maxLevel:60,skill:"Comforting Embrace — restores 60 Stamina"},
{name:"Bison",generation:1,maxLevel:60,skill:"Grip of the Titan — completes gathering on the next resource tile"},
{name:"Cheetah",generation:2,maxLevel:70,skill:"Scent Mastery — locates 500 Pet Food"},
{name:"Moose",generation:2,maxLevel:70,skill:"Horror Stare — reduces enemy Squad Health by 5%"},
{name:"Lion",generation:3,maxLevel:80,skill:"Gift of the King — finds an item in the Badland"},
{name:"Grizzly Bear",generation:3,maxLevel:80,skill:"The Howler — March Speed +30% and enemy Lethality −5%"},
{name:"Giant Rhino",generation:4,maxLevel:100,skill:"Wild Charge — all Squads Attack +10%"},
{name:"Mighty Bison",generation:4,maxLevel:100,skill:"Fearless Roar — Squad Capacity +15,000"},
{name:"Alpha Black Panther",generation:5,maxLevel:100,skill:"Deadly Bite — Troop Lethality +10%"},
{name:"Great Moose",generation:5,maxLevel:100,skill:"Antler Impact — Rally Capacity +150,000"},
{name:"Regal White Lion",generation:6,maxLevel:100,skill:"Territorial Power — Squads Defense +10%"},
{name:"Ironclad War Elephant",generation:6,maxLevel:100,skill:"Elephant's Guard — Squad Health +10%"},
{name:"Ironclad War Bear",generation:7,maxLevel:100,skill:"Ursa's Rage — reduces Enemy Squad Defense by 10%"},
];
export const KINGDOM_973_OPENED="2025-09-09";
export const KINGDOM_973_MILESTONES=[
{date:"2025-09-09",title:"Generation 1 heroes",type:"Heroes"},
{date:"2025-10-20",title:"Generation 2 heroes",type:"Heroes"},
{date:"2025-11-02",title:"Generation 1 pets",type:"Pets"},
{date:"2025-11-19",title:"Generation 2 pets",type:"Pets"},
{date:"2025-12-22",title:"Generation 3 heroes & pets",type:"Heroes & Pets"},
{date:"2026-03-16",title:"Generation 4 heroes & pets",type:"Heroes & Pets"},
{date:"2026-04-13",title:"War Academy",type:"Building"},
{date:"2026-04-27",title:"First three Masters",type:"Masters"},
{date:"2026-06-22",title:"Generation 5 heroes & pets",type:"Heroes & Pets"},
{date:"2026-09-14",title:"Generation 6 heroes & pets",type:"Heroes & Pets"},
{date:"2026-11-09",title:"9th & 10th Masters — Olander and Catherine",type:"Masters"},
{date:"2026-12-07",title:"Generation 7 heroes & pets",type:"Heroes & Pets"},
{date:"2027-01-18",title:"Advanced Truegold Research",type:"Research"},
{date:"2027-03-01",title:"Generation 8 heroes",type:"Heroes"},
{date:"2027-05-24",title:"Generation 9 heroes & Governor Gear Infusion",type:"Heroes & Gear"},
];
