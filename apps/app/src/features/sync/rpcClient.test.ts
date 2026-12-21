import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { rpcClientOf } from './rpcClient'

function fakeClient() {
  const calls: string[] = []
  const query = {
    select: vi.fn((columns: string) => {
      calls.push(`select ${columns}`)
      return query
    }),
    gt: vi.fn((column: string, value: number) => {
      calls.push(`gt ${column} ${value}`)
      return query
    }),
    lte: vi.fn((column: string, value: number) => {
      calls.push(`lte ${column} ${value}`)
      return query
    }),
    in: vi.fn((column: string, values: string[]) => {
      calls.push(`in ${column} ${values.join(',')}`)
      return query
    }),
    order: vi.fn((column: string, options: { ascending: boolean }) => {
      calls.push(`order ${column} ${options.ascending ? 'asc' : 'desc'}`)
      return query
    }),
    limit: vi.fn(async (count: number) => {
      calls.push(`limit ${count}`)
      return { data: [{ id: 'a' }], error: null, status: 200 }
    }),
  }
  const client = {
    from: vi.fn((table: string) => {
      calls.push(`from ${table}`)
      return query
    }),
    rpc: vi.fn(async () => ({ data: { status: 'saved' }, error: null, status: 200 })),
  }
  return { client: client as unknown as SupabaseClient, calls, raw: client }
}

describe('rpcClientOf', () => {
  it('reads a table in the order of the changes, after the given place', async () => {
    const { client, calls } = fakeClient()
    const answer = await rpcClientOf(client).rows('notes', 12, 200)
    expect(calls).toEqual([
      'from notes',
      'select *',
      'gt change_seq 12',
      'order change_seq asc',
      'limit 200',
    ])
    expect(answer).toEqual({ data: [{ id: 'a' }], error: null, status: 200 })
  })

  it('reads only some rows of a table by their ids', async () => {
    const { client, calls } = fakeClient()
    await rpcClientOf(client).rows('notes', 12, 50, ['a', 'b'])
    expect(calls).toContain('select *')
    expect(calls.some((call) => call.startsWith('in id'))).toBe(true)
    expect(calls).toContain('limit 50')
    expect(calls.some((call) => call.startsWith('gt'))).toBe(false)
  })

  it('reads only the id, the version and the place of a stretch of a table', async () => {
    const { client, calls } = fakeClient()
    await rpcClientOf(client).index('notes', 12, 40, 1000)
    expect(calls).toEqual([
      'from notes',
      'select id,revision,change_seq',
      'gt change_seq 12',
      'lte change_seq 40',
      'order change_seq asc',
      'limit 1000',
    ])
  })

  it('calls a function with its arguments', async () => {
    const { client, raw } = fakeClient()
    const answer = await rpcClientOf(client).rpc('sync_push_note', { p_row: {} })
    expect(raw.rpc).toHaveBeenCalledWith('sync_push_note', { p_row: {} })
    expect(answer.data).toEqual({ status: 'saved' })
  })
})
