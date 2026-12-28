/**
 * Where the tests of the pages find them. An address in numbers, because tests/serve.ts answers only there. A browser
 * may ask for "localhost" at an IPv6 address first, and Safari's engine sometimes never came back from that (GM-438).
 */
export const TEST_HOST = '127.0.0.1'
export const TEST_PORT = 4180
export const TEST_SERVER = `http://${TEST_HOST}:${TEST_PORT}`
