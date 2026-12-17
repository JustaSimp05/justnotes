import type { SupabaseClient } from '@supabase/supabase-js'
import type { RpcClient } from './supabaseRemote'

// Connects the sync to the client of Supabase of the app. Both calls use the session of the user,
// so the rules of security of each table decide what is seen.
export function rpcClientOf(client: SupabaseClient): RpcClient {
  return {
    async rpc(name, args) {
      const { data, error, status } = await client.rpc(name, args)
      return { data: data as unknown, error, status }
    },
    async rows(table, afterSeq, limit) {
      const { data, error, status } = await client
        .from(table)
        .select('*')
        .gt('change_seq', afterSeq)
        .order('change_seq', { ascending: true })
        .limit(limit)
      return { data: data as unknown, error, status }
    },
  }
}
