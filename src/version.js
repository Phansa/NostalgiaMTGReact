// Site version (semver), shown in the top-right corner. Bump it with every change pushed to
// master (see AGENTS.md section 6): PATCH for fixes, MINOR for features, MAJOR for big
// reworks. The deploy workflow adds the short commit id.
export const VERSION = '1.0.1';
export const COMMIT = (process.env.REACT_APP_COMMIT || '').slice(0, 7);
