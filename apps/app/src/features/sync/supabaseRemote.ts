import { RemoteError } from './remote'
import type { PushResult, RemoteStore } from './remote'
import { parseFolderRow, parseNoteRow } from './rows'

type RpcAnswer = {
  data: unknown
  error: { message: string; code?: string } | null
  status: number
}

// The part of the client of Supabase that the sync uses.
export type RpcClient = {
  rpc: (name: string, args: Record<string, unknown>) => Promise<RpcAnswer>
}

async function call(client: RpcClient, name: string, args: Record<string, unknown>) {
  let answer: RpcAnswer
  try {
    answer = await client.rpc(name, args)
  } catch {
    // The request itself failed: there is no connection.
    throw new RemoteError('offline', 'Could not reach the server')
  }
  if (answer.error) {
    if (answer.status === 0) throw new RemoteError('offline', 'Could not reach the server')
    if (answer.status === 401 || answer.status === 403) {
      throw new RemoteError('auth', 'Not signed in')
    }
    throw new RemoteError('server', `The server refused the request (${answer.status})`)
  }
  return answer.data
}

function readStatus(data: unknown): { status: 'saved' | 'conflict'; row: unknown } {
  if (typeof data === 'object' && data !== null) {
    const { status, row } = data as { status?: unknown; row?: unknown }
    if (status === 'saved' || status === 'conflict') return { status, row }
  }
  throw new RemoteError('server', 'The server answered something unexpected')
}

function withRemote<T>(status: 'saved' | 'conflict', remote: T | null): PushResult<T> {
  if (remote === null) throw new RemoteError('server', 'The server sent a row that is not valid')
  return { status, remote }
}

export function createSupabaseRemote(client: RpcClient): RemoteStore {
  return {
    async pushNote(row, baseRevision) {
      const data = await call(client, 'sync_push_note', {
        p_row: row,
        p_base_revision: baseRevision,
      })
      const { status, row: saved } = readStatus(data)
      return withRemote(status, parseNoteRow(saved))
    },
    async pushFolder(row, baseRevision) {
      const data = await call(client, 'sync_push_folder', {
        p_row: row,
        p_base_revision: baseRevision,
      })
      const { status, row: saved } = readStatus(data)
      return withRemote(status, parseFolderRow(saved))
    },
  }
}
