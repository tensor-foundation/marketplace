#!/usr/bin/env zx
import 'zx/globals';

const isValidatorRunning =
  (await $({ quiet: true })`lsof -t -i:8899`.exitCode) === 0;

if (isValidatorRunning) {
  // Kill the validator if it's already running.
  await $({ quiet: true })`pkill -f solana-test-validator`;
  await sleep(1000);
  echo(chalk.green('Local validator terminated!'));
} else {
  echo(chalk.yellow('Local validator is not running.'));
}
