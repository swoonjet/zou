const STOP = new Set(
  "a an and are as at be but by can do for from has have how if in into is it its just like me more my no not of on or our out so than that the their them then there these they this to up us was we what when where which who why will with you your".split(" "),
);

/** The words in a phrase that are worth searching for by themselves. */
export function keywords(phrase: string, max = 3): string[] {
  const words = phrase.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
  const useful = [...new Set(words)].filter((w) => w.length > 2 && !STOP.has(w));
  return useful.sort((a, b) => b.length - a.length).slice(0, max);
}

/** Plain visual words. An uploaded image is matched to these so sources can be searched. */
export const VISUAL_WORDS = `portrait, crowd, hands, dancer, child, street, city at night, skyline, house interior, kitchen, staircase, window, doorway,
brutalist building, church, temple, bridge, factory, shop front, market, road, car, bicycle, train, airplane, boat, map, diagram, grid, typography,
poster, book cover, magazine page, packaging, logo, handwriting, calligraphy, neon sign, signage, newspaper, stamp, playing cards, geometric pattern,
stripes, checkerboard, circles, spiral, collage, abstract painting, watercolor, woodblock print, etching, ink drawing, pencil sketch, comic, mosaic,
stained glass, tapestry, textile, embroidery, quilt, carpet, dress, suit, shoes, hat, jewelry, mask, armor, uniform, sculpture, bust, ceramic vase,
teapot, glassware, silverware, chair, table, lamp, clock, mirror, furniture, toy, puppet, musical instrument, camera, telephone, computer, machine,
robot, screen, tools, weapon, coin, food, fruit, bread, drink, still life, flowers, tree, forest, garden, leaves, mountain, desert, beach, ocean, waves,
river, lake, snow, clouds, sunset, storm, fire, smoke, stars, moon, planet, rocks, cat, dog, horse, bird, fish, insect, butterfly, snake, lion,
shadow, silhouette, fog, reflection, blur, microscope image, aerial view, x-ray, architecture model, theatre stage, sport, swimming pool, playground,
black and white photograph, landscape painting, fashion photograph`.split(",").map((w) => w.trim());
