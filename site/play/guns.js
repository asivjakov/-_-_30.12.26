/* Рисунки оружия: art/guns/<оружие>_<скин>.webp, 768 × 384, стволом вправо.
   Чтобы заменить рисунок, положите файл с тем же именем. */
const gunArt = {};
// Where the hero's palm sits on each picture, as a share of its width and height.
const gunGrip = {
  pistol: [0.297, 0.413],
  sawn: [0.349, 0.457],
  smg: [0.395, 0.571],
  rifle: [0.330, 0.524],
  flare: [0.112, 0.553],
  flame: [0.395, 0.571],
};
async function loadGuns() {
  await Promise.all(
    WEAP.flatMap((w) =>
      SKINS.map(async (s) => {
        const img = new Image(),
          key = w.id + '_' + s.id;
        img.src = 'art/guns/' + key + '.webp';
        await img.decode();
        gunArt[key] = img;
      }),
    ),
  );
}
// Fits the 2:1 picture into the given box, centred.
function drawGun(c, x0, y0, wd, ht, w, s) {
  const img = gunArt[w.id + '_' + s.id],
    width = Math.min(wd, ht * 2);
  if (!img) return;
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, x0 + (wd - width) / 2, y0 + ht / 2 - width / 4, width, width / 2);
}
function gunCanvas(el, w, s) {
  const r = el.getBoundingClientRect(),
    d = Math.min(2, devicePixelRatio || 1);
  el.width = Math.max(1, r.width * d);
  el.height = Math.max(1, r.height * d);
  const c = el.getContext('2d');
  c.setTransform(d, 0, 0, d, 0, 0);
  c.clearRect(0, 0, r.width, r.height);
  drawGun(c, 6, 4, r.width - 12, r.height - 8, w, s);
}
