// Site version shown in the top-right corner. Bump it by 1 with every change pushed to master
// (see AGENTS.md section 6). The deploy workflow adds the short commit id.
export const VERSION = 1;
export const COMMIT = (process.env.REACT_APP_COMMIT || '').slice(0, 7);
