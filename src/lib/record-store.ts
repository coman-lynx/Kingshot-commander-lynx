import { z } from "zod";
import { supabase } from "./supabase";
import type { AccountRecord, RecordCategory } from "./types";

export async function listAccountRecords(accountId:string, category:RecordCategory):Promise<AccountRecord[]> {
  const {data,error}=await supabase.from("account_records").select("*").eq("account_id",accountId).eq("category",category).order("updated_at",{ascending:false});
  if(error)throw error;
  return (data??[]) as AccountRecord[];
}

export async function saveValidatedRecord<T extends object>(args:{
  accountId:string;
  category:RecordCategory;
  recordId?:string;
  recordName:string;
  data:unknown;
  schema:z.ZodType<T>;
}):Promise<void> {
  const parsed=args.schema.safeParse(args.data);
  if(!parsed.success)throw new Error(parsed.error.issues[0]?.message??"Record validation failed.");
  const payload={record_name:args.recordName.trim(),data:parsed.data as Record<string,unknown>};
  if(!payload.record_name)throw new Error("Record name is required.");
  const result=args.recordId
    ? await supabase.from("account_records").update(payload).eq("id",args.recordId).eq("account_id",args.accountId).eq("category",args.category).select("id").maybeSingle()
    : await supabase.from("account_records").insert({account_id:args.accountId,category:args.category,...payload});
  if(result.error)throw result.error;
  if(args.recordId&&!result.data)throw new Error("Record not found or access denied.");
}

export async function deleteAccountRecord(args:{accountId:string;category:RecordCategory;recordId:string}):Promise<void> {
  const {data,error}=await supabase.from("account_records").delete().eq("id",args.recordId).eq("account_id",args.accountId).eq("category",args.category).select("id").maybeSingle();
  if(error)throw error;
  if(!data)throw new Error("Record not found or access denied.");
}