// Preserve OSM display names. Prefer the campus outline over a duplicate pin.
function category(t) {
  const kind =
    t.amenity || t.healthcare || t.leisure || t.shop || t.tourism || t.building;
  if (
    [
      "university",
      "college",
      "school",
      "kindergarten",
      "library",
      "educational_institution",
    ].includes(kind)
  )
    return "Education";
  if (["hospital", "clinic", "pharmacy", "dentist", "doctors"].includes(kind))
    return "Health";
  if (
    [
      "stadium",
      "park",
      "playground",
      "pitch",
      "theatre",
      "golf_course",
      "fitness_centre",
    ].includes(kind)
  )
    return "Recreation";
  if (["place_of_worship", "mosque", "temple", "church"].includes(kind))
    return "Worship";
  if (["restaurant", "cafe", "fast_food", "food_court"].includes(kind))
    return "Food";
  if (t.shop || kind === "marketplace") return "Shopping";
  if (
    t.office ||
    t.public_transport ||
    t.tourism ||
    t.historic ||
    t.amenity ||
    t.building === "commercial"
  )
    return "Services";
}
export function landmarks(elements, project, map) {
  const result = [];
  for (const item of elements.sort(
    (a, b) => Number(a.type === "node") - Number(b.type === "node"),
  )) {
    const t = item.tags;
    const name = (t["name:en"] || t.name || t["name:bn"] || "").trim();
    const group = category(t);
    if (!group || !name || /^\d+$/.test(name)) continue;
    const p = project(item.center ?? item);
    const [x, z] = p;
    if (
      !Number.isFinite(x + z) ||
      x < map.left ||
      x > map.right ||
      z < map.top ||
      z > map.bottom ||
      (map.config.radius && Math.hypot(x, z) > map.config.radius)
    )
      continue;
    if (
      result.some(
        (a) =>
          a.name.toLowerCase() === name.toLowerCase() &&
          Math.hypot(a.p[0] - x, a.p[1] - z) < 180,
      )
    )
      continue;
    const tag = t.amenity || t.shop || t.leisure || t.healthcare;
    const rank =
      ["university", "stadium", "mall"].includes(tag) ||
      (tag === "hospital" && /hospital/i.test(name))
        ? 1
        : [
              "school",
              "college",
              "park",
              "place_of_worship",
              "clinic",
              "hospital",
              "supermarket",
              "marketplace",
            ].includes(tag)
          ? 2
          : t.shop
            ? 4
            : 3;
    result.push({ name, group, rank, p });
  }
  return result.sort(
    (a, b) => a.rank - b.rank || a.name.localeCompare(b.name, "en"),
  );
}
