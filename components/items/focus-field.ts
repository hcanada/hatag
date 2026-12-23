/**
 * Takes the user to the first of these fields that can be filled in now. The
 * city, for example, is locked until there is a province.
 */
export function focusField(...ids: string[]) {
  const field = ids
    .map((id) => document.getElementById(id))
    .find((element) => element && !element.matches(":disabled"));
  field?.focus({ preventScroll: true });
  // The label is above the field, so not at the very top.
  field?.scrollIntoView({ block: "center", behavior: "smooth" });
}

/** The same for a form about an Item. `errors` has a message per bad field. */
export function focusItemError(errors: Record<string, string | undefined>) {
  const order = ["title", "description", "category", "city_code", "barangay_code", "photos"];
  const first = order.find((name) => errors[name]);
  if (first) focusField(first, "province");
}
