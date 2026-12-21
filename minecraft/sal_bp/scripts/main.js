import { world, Difficulty } from "@minecraft/server";

const KOMUT = "sal";

// Oyuncunun yakınında, yerde beliren yaratıklar
const YER = [
  "zombie", "zombie_villager_v2", "husk", "drowned", "skeleton", "stray", "bogged", "parched",
  "wither_skeleton", "creeper", "spider", "cave_spider", "enderman", "endermite", "silverfish",
  "witch", "slime", "magma_cube", "blaze", "breeze", "creaking", "guardian", "shulker",
  "pillager", "vindicator", "evocation_illager", "vex",
  "piglin", "piglin_brute", "zombie_pigman", "hoglin", "zoglin",
  "zombie_nautilus", "frostbite", // yeni sürümler; eskisinde atlanır
];
// Büyükler: biraz daha uzakta
const GUCLU = ["warden", "wither", "ravager", "elder_guardian"];
// Uçanlar: havada
const HAVA = ["ender_dragon", "ghast", "phantom"];

// Oyuncunun hizasına en yakın, altı dolu ve iki blok boş yeri arar
function zeminBul(dim, x, y, z) {
  for (const dy of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
    try {
      const b = dim.getBlock({ x, y: y + dy, z });
      const alt = b?.below();
      if (b?.isAir && b.above()?.isAir && alt && !alt.isAir && !alt.isLiquid) {
        return { x: Math.floor(x) + 0.5, y: b.y, z: Math.floor(z) + 0.5 };
      }
    } catch { /* yüklenmemiş ya da dünya sınırı dışında */ }
  }
  return undefined;
}

function sal(player) {
  const dim = player.dimension;
  const o = player.location;

  // Barışçıl zorlukta canavarlar anında silinir
  if (world.getDifficulty() === Difficulty.Peaceful) {
    world.setDifficulty(Difficulty.Normal);
    player.sendMessage("§eZorluk Barışçıl'dı, Normal yapıldı.");
  }

  let sayi = 0;
  const cikar = (ad, yer) => {
    try {
      const e = dim.spawnEntity(`minecraft:${ad}`, yer);
      sayi++;
      // Zombi ve iskeletler gündüz yanmasın
      e.addEffect("fire_resistance", 20000000, { showParticles: false });
    } catch (hata) {
      console.warn(`[sal] ${ad}: ${hata}`);
    }
  };
  const halka = (liste, yaricap, yukseklik) =>
    liste.forEach((ad, i) => {
      const aci = (i / liste.length) * Math.PI * 2;
      const r = yaricap + (i % 3) * 2;
      const x = o.x + Math.cos(aci) * r;
      const z = o.z + Math.sin(aci) * r;
      if (yukseklik) cikar(ad, { x, y: o.y + yukseklik, z });
      else cikar(ad, zeminBul(dim, x, o.y, z) ?? o);
    });

  halka(YER, 5, 0);
  halka(GUCLU, 11, 0);
  halka(HAVA, 8, 14);

  world.sendMessage(`§4§l${sayi} canavar salındı! KAÇ!`);
}

world.afterEvents.chatSend.subscribe(({ message, sender }) => {
  if (message.trim().toLowerCase() === KOMUT) sal(sender);
});
