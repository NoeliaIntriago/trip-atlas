/**
 * Supabase reports a refused sign-up (our invite check in handle_new_user) as
 * "Database error saving new user". Anything else is a normal sign-in failure.
 */
export function isNotInvited(message: string | null | undefined) {
  return /database error saving new user/i.test(message ?? "");
}
