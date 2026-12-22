import { selection } from './selection.ts';
// Run from the site root. Print a proposed selection only, never install it.
import { execFileSync } from 'node:child_process';
import { check } from './channels.ts';
const [site, agent] = process.argv.slice(2);
check(site && agent && ![site, agent].includes('*'));
const result = JSON.parse(
  execFileSync('klz', ['module', 'inspect', 'commerce', '--format', 'json'], { encoding: 'utf8' }),
);
check(result.ok);
console.log(JSON.stringify(selection(result.data.installation.routes, site, agent), null, 2));
