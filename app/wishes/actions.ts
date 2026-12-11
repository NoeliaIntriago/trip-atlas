"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { WISH_SELECT, type Wish } from "@/lib/types";
import { wishNoteSchema, wishSchema } from "@/lib/validation";

const refresh = () => {
  revalidatePath("/wishes");
  revalidatePath("/atlas");
};

/** Adds a place to "Por visitar". Returns the saved wish, or null if it couldn't be saved. */
export async function addWish(raw: unknown): Promise<Wish | null> {
  const parsed = wishSchema.safeParse(raw);
  if (!parsed.success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wishes")
    .insert({ ...parsed.data, country_code: parsed.data.country_code || null })
    .select(WISH_SELECT)
    .single();
  if (error || !data) {
    console.error(`add wish failed: ${error?.code} ${error?.message}`);
    return null;
  }
  refresh();
  return data as Wish;
}

/** Saves a wish's note (empty removes it). Returns false if it couldn't be saved. */
export async function setWishNote(wishId: string, note: string): Promise<boolean> {
  const id = z.uuid().safeParse(wishId);
  const text = wishNoteSchema.safeParse(note);
  if (!id.success || !text.success) return false;
  const supabase = await createClient();
  const { error } = await supabase
    .from("wishes")
    .update({ note: text.data || null })
    .eq("id", id.data);
  if (error) {
    console.error(`wish note failed: ${error.code} ${error.message}`);
    return false;
  }
  refresh();
  return true;
}

/** Takes a place off the list. Returns false if it couldn't be removed. */
export async function deleteWish(wishId: string): Promise<boolean> {
  const id = z.uuid().safeParse(wishId);
  if (!id.success) return false;
  const supabase = await createClient();
  const { error } = await supabase.from("wishes").delete().eq("id", id.data);
  if (error) {
    console.error(`delete wish failed: ${error.code} ${error.message}`);
    return false;
  }
  refresh();
  return true;
}
