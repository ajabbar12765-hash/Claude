import { describe } from './genes.js';

/** A story-sized picture of the guest's firework over the city. */
export async function keepsake(scene, g) {
  await Promise.all([document.fonts.load('500 96px Bodoni'), document.fonts.load('500 34px Instrument')]).catch(() => {});
  const W = 1080;
  const H = 1920;
  const card = scene.capture(g, W, H);
  const c = card.getContext('2d');
  const shade = c.createLinearGradient(0, H * 0.8, 0, H);
  shade.addColorStop(0, 'rgb(5 8 24 / 0)');
  shade.addColorStop(1, 'rgb(5 8 24 / .85)');
  c.fillStyle = shade;
  c.fillRect(0, H * 0.8, W, H * 0.2);
  c.textAlign = 'center';
  c.fillStyle = '#f4f5fb';
  c.shadowColor = 'rgb(5 8 24 / .8)';
  c.shadowBlur = 26;
  c.font = '500 92px Bodoni, Didot, serif';
  c.fillText('I wished Amaar', W / 2, 210);
  c.fillText('a happy 2027', W / 2, 308);
  c.font = '500 38px Instrument, sans-serif';
  c.fillText(describe(g), W / 2, H - 172);
  c.fillStyle = '#ffb757';
  c.fillText(location.host, W / 2, H - 112);
  return new Promise((done, fail) => card.toBlob((b) => (b ? done(b) : fail(new Error('no image'))), 'image/jpeg', 0.92));
}
