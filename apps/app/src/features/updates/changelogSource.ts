import changelog from '../../../../../CHANGELOG.md?raw'
import { parseChangelog } from './changelog'

// The CHANGELOG of the project, as it was when this version was built. It goes inside the app, so
// the notes of the version that is running are there without a connection.
export const BUNDLED_RELEASES = parseChangelog(changelog)
