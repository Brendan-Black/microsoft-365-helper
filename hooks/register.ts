import type { Register } from 'claude-code'
import { registerTeamsTag } from './rules/teams-tag'

// One rule per file under ./rules. Compose each with a direct call: the mod
// loader only accepts callees that are declared in or imported from the module.
export const register: Register = (on, $) => {
  registerTeamsTag(on, $)
}
