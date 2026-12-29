import { DemoRepository } from "./demo-repository";
import { SupabaseRepository } from "./supabase-repository";
import { isSupabaseConfigured } from "./supabase-client";
import type { IVyaktiFinRepository } from "./repository-interface";

export function getActiveRepository(): IVyaktiFinRepository {
  return isSupabaseConfigured() ? new SupabaseRepository() : new DemoRepository();
}

export type { IVyaktiFinRepository };
