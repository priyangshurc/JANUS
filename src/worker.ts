import { run, type Job, type Lab } from './lab'
let lab: Lab = { active: 0, branches: [] }
self.onmessage = ({ data }: { data: Job }) => {
  try {
    lab = run(lab, data, (progress) => self.postMessage({ progress }))
    // The view receives snapshots only. Unchanged branches stay in its local cache.
    const single =
      data.type === 'policy' || data.type === 'fork' || (data.type === 'advance' && !data.sync)
    self.postMessage({
      result: single ? { ...lab, branches: lab.branches.filter((b) => b.id === lab.active) } : lab,
      single,
    })
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : String(e) })
  }
}
