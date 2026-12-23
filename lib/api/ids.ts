// Checks for IDs in a request body, so a bad one never reaches the database.

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const isUserId = (value: unknown): value is string =>
  typeof value === "string" && UUID.test(value);

export const isId = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;
