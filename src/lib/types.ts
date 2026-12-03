export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type PlayerAccount = {
  id: string;
  owner_id: string;
  account_name: string;
  game: string;
  kingdom: number | null;
  player_name: string | null;
  total_power: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  external_player_id: string | null;
  data_source: string | null;
  sync_status: "never_synced" | "pending" | "success" | "partial" | "failed";
  last_synced_at: string | null;
  last_sync_error: string | null;
  source_version: string | null;
};

export type AccountRecord = {
  id: string;
  account_id: string;
  category: string;
  record_name: string;
  data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type ChangeLogEntry = {
  id: string;
  account_id: string;
  category: string | null;
  description: string;
  old_data: Json | null;
  new_data: Json | null;
  created_at: string;
  action: string | null;
  source: string;
};

export type Snapshot = {
  id: string;
  account_id: string;
  snapshot_date: string;
  captured_at: string;
  source: string;
  source_version: string | null;
  completeness: "complete" | "partial";
  data: Record<string, unknown>;
};

export type SyncRun = {
  id: string;
  account_id: string;
  source: string;
  status: "running" | "success" | "partial" | "failed";
  started_at: string;
  finished_at: string | null;
  records_received: number;
  error_code: string | null;
  error_message: string | null;
  details: Record<string, unknown>;
};

export const RECORD_CATEGORIES = [
  "heroes", "hero_gear", "hero_shards", "pets", "governor_gear", "charms", "buildings",
  "research", "troops", "resources", "mystery_trials", "formations",
  "upgrades", "sources", "masters", "buffs", "game_sync", "provider_heroes",
] as const;
export type RecordCategory = typeof RECORD_CATEGORIES[number];