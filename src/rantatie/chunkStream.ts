import { Group, InstancedMesh, type Object3D } from 'three'

type Job = () => Object3D | null
type Reach = { behind: number; ahead: number }

export function createChunkStream(chunkLength: number, totalLength: number, { behind, ahead }: Reach, jobsFor: (from: number) => Job[]) {
  const group = new Group()
  const chunks = new Map<number, Group>()
  let queue: { chunk: number; job: Job }[] = []
  let lastAlong = -Infinity

  const lastChunk = Math.ceil(totalLength / chunkLength) - 1
  const isWanted = (chunk: number, along: number) => (chunk + 1) * chunkLength > along - behind && chunk * chunkLength < along + ahead

  const drop = (chunk: number, parts: Group) => {
    parts.traverse((part) => { if (part instanceof InstancedMesh) part.dispose() })
    group.remove(parts)
    chunks.delete(chunk)
    queue = queue.filter((waiting) => waiting.chunk !== chunk)
  }
  const plan = (along: number) => {
    chunks.forEach((parts, chunk) => { if (!isWanted(chunk, along)) drop(chunk, parts) })
    for (let chunk = Math.max(0, Math.floor((along - behind) / chunkLength)); chunk <= lastChunk && isWanted(chunk, along); chunk++) {
      if (chunks.has(chunk)) continue
      const parts = new Group()
      chunks.set(chunk, parts)
      group.add(parts)
      queue.push(...jobsFor(chunk * chunkLength).map((job) => ({ chunk, job })))
    }
  }
  const buildNext = () => {
    const next = queue.shift()
    const part = next?.job()
    if (next && part) chunks.get(next.chunk)?.add(part)
  }

  const follow = (along: number) => {
    const hasJumped = Math.abs(along - lastAlong) > chunkLength * 2
    lastAlong = along
    plan(along)
    if (hasJumped) while (queue.length) buildNext()
    else buildNext()
  }
  return { group, follow }
}
