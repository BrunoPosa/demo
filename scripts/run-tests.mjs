import { spawnSync } from 'node:child_process'

const SUITES = ['test:unit', 'test:e2e']

// Run every suite even after a failure so one run reports all broken suites.
const results = SUITES.map((suite) => {
  console.log(`\n> Running npm run ${suite}\n`)
  const run = spawnSync('npm', ['run', suite], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  return { suite, passed: run.status === 0 }
})

console.log('\nTest summary:')
for (const { suite, passed } of results) {
  console.log(`  ${passed ? 'PASS' : 'FAIL'}  ${suite}`)
}

const failedSuites = results.filter(({ passed }) => !passed)
if (failedSuites.length > 0) {
  console.error(`\nFailed: ${failedSuites.map(({ suite }) => suite).join(', ')}`)
  process.exit(1)
}
