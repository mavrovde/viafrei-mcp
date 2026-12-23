/**
 * The street a question names as its place ("Neureuter Straße, Karlsruhe", "Kaiserstr. 5 in Karlsruhe"), so an answer
 * that lists streets can say of this one whether it is among them. Undefined where the text names a town, a stop or a
 * road number: a town called after a street ("Neustadt an der Weinstraße") is a town.
 */

/** A name as two spellings of one street share it: "Kaiserstr." and "Kaiser-Straße" are "kaiserstrasse". */
export const streetKey = (name: string): string =>
  name.normalize("NFC").toLocaleLowerCase("de").replace(/ß/gu, "ss").replace(/str(?:\.|(?=\s|$))/gu, "strasse").replace(/[\s.'’-]+/gu, "");

/** A word that ends as a street's name does; "Platz" and "Ring" are left out, as they name stops and landmarks too. */
const isStreetWord = (word: string): boolean => /(?:stra(?:ß|ss)e|str\.?|gasse|weg|allee|chaussee|damm|ufer|pfad)$/iu.test(word);

export function askedStreet(place: string | undefined, town: string | undefined): string | undefined {
  if (place === undefined) return undefined;
  const parts = place.split(/,|\s+in\s+/u).map((p) => p.trim().replace(/^\d{5}\s+/u, "")).filter((p) => p !== "");
  for (const part of parts) {
    const words = part.replace(/\s+\d{1,4}\s*[a-z]?$/iu, "").split(/\s+/u);
    const at = words.findIndex(isStreetWord);
    // "Am Friedhof, Karlsruhe": a street by its preposition, where the town stands beside it.
    const prepositioned = parts.length > 1 && words.length > 1 && /^(?:am|an|auf|hinter|im|unter|vor|zum|zur)$/iu.test(words[0]!);
    if (at < 0 && !prepositioned) continue;
    // "Straße des 17. Juni": the name goes on after its street word; "Neureuter Straße Karlsruhe": it ends with it.
    const name = (at <= 0 ? words : words.slice(0, at + 1)).join(" ").replace(/\s+\d{1,4}\s*[a-z]?$/iu, "");
    return town !== undefined && streetKey(town).includes(streetKey(name)) ? undefined : name;
  }
  return undefined;
}
