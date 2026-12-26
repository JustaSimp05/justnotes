import type { SupabaseClient } from '@supabase/supabase-js'
import type { RpcClient } from './supabaseRemote'

const IMAGE_BUCKET = 'note-images'

// The storage reports the status in its errors. Without one, the request did not get an answer.
function statusOf(error: unknown): number {
  if (typeof error !== 'object' || error === null) return 200
  const { statusCode, status } = error as { statusCode?: unknown; status?: unknown }
  const value = Number(statusCode ?? status)
  return Number.isFinite(value) ? value : 0
}

// Connects the sync to the client of Supabase of the app. Both calls use the session of the user,
// so the rules of security of each table decide what is seen.
export function rpcClientOf(client: SupabaseClient): RpcClient {
  return {
    async rpc(name, args) {
      const { data, error, status } = await client.rpc(name, args)
      return { data: data as unknown, error, status }
    },
    async userId() {
      const { data } = await client.auth.getSession()
      return data.session?.user.id ?? null
    },
    async upload(path, file, bucket = IMAGE_BUCKET) {
      const { error } = await client.storage
        .from(bucket)
        .upload(path, file, { upsert: false, contentType: file.type })
      return { data: null, error, status: statusOf(error) }
    },
    async download(path, bucket = IMAGE_BUCKET) {
      const { data, error } = await client.storage.from(bucket).download(path)
      return { data: data as unknown, error, status: statusOf(error) }
    },
    async purgedAttachments() {
      const { data, error, status } = await client
        .from('purged_attachments')
        .select('attachment_id')
        .limit(100)
      return { data: data as unknown, error, status }
    },
    async clearPurgedAttachments(ids) {
      const { data, error, status } = await client
        .from('purged_attachments')
        .delete()
        .in('attachment_id', ids)
      return { data: data as unknown, error, status }
    },
    async purgedFiles() {
      const { data, error, status } = await client
        .from('purged_files')
        .select('image_id')
        .limit(100)
      return { data: data as unknown, error, status }
    },
    async remove(paths, bucket = IMAGE_BUCKET) {
      const { data, error } = await client.storage.from(bucket).remove(paths)
      return { data: data as unknown, error, status: statusOf(error) }
    },
    async clearPurgedFiles(ids) {
      const { data, error, status } = await client.from('purged_files').delete().in('image_id', ids)
      return { data: data as unknown, error, status }
    },
    async rows(table, afterSeq, limit, ids) {
      const query = client.from(table).select('*')
      const { data, error, status } = await (ids === undefined
        ? query.gt('change_seq', afterSeq).order('change_seq', { ascending: true }).limit(limit)
        : query.in('id', [...ids]).limit(limit))
      return { data: data as unknown, error, status }
    },
    async index(table, afterSeq, upToSeq, limit) {
      const { data, error, status } = await client
        .from(table)
        .select('id,revision,change_seq')
        .gt('change_seq', afterSeq)
        .lte('change_seq', upToSeq)
        .order('change_seq', { ascending: true })
        .limit(limit)
      return { data: data as unknown, error, status }
    },
  }
}
