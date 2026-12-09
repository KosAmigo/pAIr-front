import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  OVERALL_LABEL,
  bucketSeconds,
  countIn,
  pointIndexAt,
  formatMs,
  formatUptime,
  lastOf,
  linePath,
  overallLevel,
  percentOf,
} from '../src/pages/console/monitoringView.ts'

const item = (level) => ({ label: 'x', level, detail: '' })

test('가장 나쁜 항목이 전체 상태: ALERT > WARN > OK', () => {
  assert.equal(overallLevel([item('OK'), item('OK')]), 'OK')
  assert.equal(overallLevel([item('OK'), item('WARN')]), 'WARN')
  assert.equal(overallLevel([item('WARN'), item('ALERT'), item('OK')]), 'ALERT')
  assert.equal(overallLevel([]), 'OK')
})

test('전체 상태 이름', () => {
  assert.equal(OVERALL_LABEL.OK, '정상')
  assert.equal(OVERALL_LABEL.WARN, '주의')
  assert.equal(OVERALL_LABEL.ALERT, '확인 필요')
})

test('percentOf 는 0 으로 나누지 않고 100 을 넘기지 않는다', () => {
  assert.equal(percentOf(5, 0), 0)
  assert.equal(percentOf(150, 100), 100)
  assert.equal(percentOf(25, 100), 25)
})

test('linePath: 빈 값은 빈 문자열, 한 점은 점 하나, 최댓값은 맨 위', () => {
  assert.equal(linePath([], 100, 50), '')
  assert.equal(linePath([5], 100, 50), 'M0.0 0.0')
  assert.equal(linePath([0, 10], 100, 50), 'M0.0 50.0 L100.0 0.0')
  assert.equal(linePath([0, 0], 100, 50), 'M0.0 50.0 L100.0 50.0')
})

test('linePath: max 를 주면 그 값이 기준이고 넘는 값은 맨 위에서 자른다', () => {
  assert.equal(linePath([50, 200], 100, 100, 100), 'M0.0 50.0 L100.0 0.0')
})

test('formatUptime 과 lastOf', () => {
  assert.equal(formatUptime(59), '0분')
  assert.equal(formatUptime(3700), '1시간 1분')
  assert.equal(formatUptime(90000), '1일 1시간')
  assert.equal(lastOf([]), 0)
  assert.equal(lastOf([1, 2, 3]), 3)
})

test('formatMs', () => {
  assert.equal(formatMs(40), '40ms')
  assert.equal(formatMs(2500), '2.5초')
})

test('마우스 위치(0~1)에서 가장 가까운 점 번호', () => {
  assert.equal(pointIndexAt(0, 60), 0)
  assert.equal(pointIndexAt(1, 60), 59)
  assert.equal(pointIndexAt(0.5, 5), 2)
  assert.equal(pointIndexAt(-1, 5), 0)
  assert.equal(pointIndexAt(2, 5), 4)
  assert.equal(pointIndexAt(0.3, 1), 0)
  assert.equal(pointIndexAt(0.3, 0), -1)
})

test('점 하나가 담는 시간과 건수: 24시간은 5분, 나머지는 10초', () => {
  assert.equal(bucketSeconds('10m'), 10)
  assert.equal(bucketSeconds('1h'), 10)
  assert.equal(bucketSeconds('24h'), 300)
  assert.equal(countIn(5, 10, 1), 50)
  assert.equal(countIn(5, 300, 1), 1500)
  assert.equal(countIn(600, 10, 60), 100)
})
