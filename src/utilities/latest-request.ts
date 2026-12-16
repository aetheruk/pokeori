/** Prevent an older asynchronous read from replacing a more recent view. */
export function createLatestRequest() {
  let latest = 0
  return {
    begin: () => ++latest,
    isLatest: (request: number) => request === latest,
  }
}
