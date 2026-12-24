import { GENERIC_ERROR } from "@/features/booking/errors";

/** Postgres errors from admin writes -> text an admin can act on. */
export function adminDbError(error: { code?: string; message?: string } | null): string {
  switch (error?.code) {
    case "23505":
      return "That slug or position is already taken.";
    case "23514":
      return "A value isn't allowed (for example capacity below seats already booked, or an end time before the start).";
    case "23503":
      return "This item is still referenced by other records.";
    case "42501":
      return "You don't have permission to do that.";
    default:
      return GENERIC_ERROR;
  }
}
